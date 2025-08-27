// Post Data Management Service
// Handles local storage, caching, and data persistence for LinkedIn posts

interface LinkedInPost {
  id: string;
  title: string;
  content: string;
  excerpt: string;
  publishedAt: string;
  readTime: number;
  likes: number;
  comments: number;
  views: number;
  linkedinUrl: string;
  author: {
    name: string;
    title: string;
    profileImage: string;
  };
  media?: {
    type: 'image' | 'video' | 'document';
    url: string;
    thumbnail?: string;
  };
  tags: string[];
}

interface CacheData {
  posts: LinkedInPost[];
  lastUpdated: string;
  expiresAt: string;
}

interface PostComment {
  id: string;
  text: string;
  author?: string;
  createdAt: string;
}

interface PostMetrics {
  views: number;
  lastViewed: string;
  timeSpent: number;
}

class PostDataManager {
  private readonly CACHE_KEY = 'linkedin_posts_cache';
  private readonly METRICS_KEY = 'post_metrics';
  private readonly FAVORITES_KEY = 'favorite_posts';
  private readonly USER_POSTS_KEY = 'user_posts_permanent';
  private readonly LIKED_POSTS_KEY = 'liked_posts';
  private readonly COMMENTS_KEY = 'post_comments';
  private readonly CACHE_DURATION = 30 * 60 * 1000; // 30 minutes in milliseconds

  /**
   * Cache Management
   */

  // Save posts to local storage with expiration
  savePosts(posts: LinkedInPost[]): void {
    try {
      const cacheData: CacheData = {
        posts,
        lastUpdated: new Date().toISOString(),
        expiresAt: new Date(Date.now() + this.CACHE_DURATION).toISOString(),
      };

      localStorage.setItem(this.CACHE_KEY, JSON.stringify(cacheData));
      console.log(`Cached ${posts.length} posts`);
    } catch (error) {
      console.error('Error saving posts to cache:', error);
    }
  }

  // Load posts from local storage (merges permanent user posts with cached network posts)
  loadPosts(): LinkedInPost[] | null {
    try {
      const userPosts: LinkedInPost[] = this.getUserPosts();

      const cached = localStorage.getItem(this.CACHE_KEY);
      if (!cached) {
        // No network cache, return user posts (if any) with likes applied
        const onlyUser = this.applyLikesToPosts(userPosts);
        return onlyUser.length ? onlyUser : null;
      }

      const cacheData: CacheData = JSON.parse(cached);

      // If cache expired, clear it but still return user posts
      if (new Date() > new Date(cacheData.expiresAt)) {
        this.clearCache();
        const onlyUser = this.applyLikesToPosts(userPosts);
        return onlyUser.length ? onlyUser : null;
      }

      // Merge user posts with cached posts (avoid duplicates by id)
      const merged = [
        ...userPosts,
        ...cacheData.posts.filter(cp => !userPosts.some(up => up.id === cp.id))
      ];

      const withLikes = this.applyLikesToPosts(merged);
      const withComments = this.applyCommentsToPosts(withLikes);
      console.log(`Loaded ${withComments.length} posts (user + cached)`);
      return withComments;
    } catch (error) {
      console.error('Error loading posts from cache:', error);
      // Do not clear user posts; only clear corrupted cache
      this.clearCache();
      const userPosts = this.getUserPosts();
      const onlyUser = this.applyCommentsToPosts(this.applyLikesToPosts(userPosts));
      return onlyUser.length ? onlyUser : null;
    }
  }

  // Check if cache is valid and not expired
  isCacheValid(): boolean {
    try {
      const cached = localStorage.getItem(this.CACHE_KEY);
      if (!cached) return false;

      const cacheData: CacheData = JSON.parse(cached);
      return new Date() <= new Date(cacheData.expiresAt);
    } catch {
      return false;
    }
  }

  // Get cache metadata
  getCacheInfo(): { lastUpdated: string | null; expiresAt: string | null; isValid: boolean } {
    try {
      const cached = localStorage.getItem(this.CACHE_KEY);
      if (!cached) {
        return { lastUpdated: null, expiresAt: null, isValid: false };
      }

      const cacheData: CacheData = JSON.parse(cached);
      return {
        lastUpdated: cacheData.lastUpdated,
        expiresAt: cacheData.expiresAt,
        isValid: this.isCacheValid(),
      };
    } catch {
      return { lastUpdated: null, expiresAt: null, isValid: false };
    }
  }

  // Clear cache
  clearCache(): void {
    localStorage.removeItem(this.CACHE_KEY);
    console.log('Cache cleared');
  }

  /**
   * Post Metrics and Analytics
   */

  // Track post view
  trackPostView(postId: string): void {
    try {
      const metrics = this.getPostMetrics(postId);
      const updatedMetrics: PostMetrics = {
        views: metrics.views + 1,
        lastViewed: new Date().toISOString(),
        timeSpent: metrics.timeSpent,
      };

      this.savePostMetrics(postId, updatedMetrics);
    } catch (error) {
      console.error('Error tracking post view:', error);
    }
  }

  // Track time spent on post
  trackTimeSpent(postId: string, timeSpent: number): void {
    try {
      const metrics = this.getPostMetrics(postId);
      const updatedMetrics: PostMetrics = {
        ...metrics,
        timeSpent: metrics.timeSpent + timeSpent,
      };

      this.savePostMetrics(postId, updatedMetrics);
    } catch (error) {
      console.error('Error tracking time spent:', error);
    }
  }

  // Get post metrics
  getPostMetrics(postId: string): PostMetrics {
    try {
      const allMetrics = JSON.parse(localStorage.getItem(this.METRICS_KEY) || '{}');
      return allMetrics[postId] || {
        views: 0,
        lastViewed: '',
        timeSpent: 0,
      };
    } catch {
      return { views: 0, lastViewed: '', timeSpent: 0 };
    }
  }

  // Save post metrics
  private savePostMetrics(postId: string, metrics: PostMetrics): void {
    try {
      const allMetrics = JSON.parse(localStorage.getItem(this.METRICS_KEY) || '{}');
      allMetrics[postId] = metrics;
      localStorage.setItem(this.METRICS_KEY, JSON.stringify(allMetrics));
    } catch (error) {
      console.error('Error saving post metrics:', error);
    }
  }

  // Get all metrics
  getAllMetrics(): Record<string, PostMetrics> {
    try {
      return JSON.parse(localStorage.getItem(this.METRICS_KEY) || '{}');
    } catch {
      return {};
    }
  }

  /**
   * Favorites Management
   */

  // Add post to favorites
  addToFavorites(postId: string): void {
    try {
      const favorites = this.getFavorites();
      if (!favorites.includes(postId)) {
        favorites.push(postId);
        localStorage.setItem(this.FAVORITES_KEY, JSON.stringify(favorites));
        console.log(`Added post ${postId} to favorites`);
      }
    } catch (error) {
      console.error('Error adding to favorites:', error);
    }
  }

  // Remove post from favorites
  removeFromFavorites(postId: string): void {
    try {
      const favorites = this.getFavorites();
      const updatedFavorites = favorites.filter(id => id !== postId);
      localStorage.setItem(this.FAVORITES_KEY, JSON.stringify(updatedFavorites));
      console.log(`Removed post ${postId} from favorites`);
    } catch (error) {
      console.error('Error removing from favorites:', error);
    }
  }

  // Get favorite post IDs
  getFavorites(): string[] {
    try {
      return JSON.parse(localStorage.getItem(this.FAVORITES_KEY) || '[]');
    } catch {
      return [];
    }
  }

  // Check if post is favorite
  isFavorite(postId: string): boolean {
    return this.getFavorites().includes(postId);
  }

  /**
   * User Posts Management (Persistent, no expiration)
   */

  // Get user-created posts
  getUserPosts(): LinkedInPost[] {
    try {
      return JSON.parse(localStorage.getItem(this.USER_POSTS_KEY) || '[]');
    } catch {
      return [];
    }
  }

  // Add a new user-created post (persistent)
  addUserPost(post: LinkedInPost): void {
    try {
      const posts = this.getUserPosts();
      posts.unshift(post);
      localStorage.setItem(this.USER_POSTS_KEY, JSON.stringify(posts));
    } catch (error) {
      console.error('Error saving user post:', error);
    }
  }

  // Update an existing user-created post
  updateUserPost(updated: LinkedInPost): void {
    try {
      const posts = this.getUserPosts().map(p => p.id === updated.id ? updated : p);
      localStorage.setItem(this.USER_POSTS_KEY, JSON.stringify(posts));
    } catch (error) {
      console.error('Error updating user post:', error);
    }
  }

  // Remove a user-created post
  removeUserPost(postId: string): void {
    try {
      const posts = this.getUserPosts().filter(p => p.id !== postId);
      localStorage.setItem(this.USER_POSTS_KEY, JSON.stringify(posts));
    } catch (error) {
      console.error('Error removing user post:', error);
    }
  }

  /**
   * Likes Management (per-user, persisted)
   */

  // Get liked post IDs
  getLikedPostIds(): string[] {
    try {
      return JSON.parse(localStorage.getItem(this.LIKED_POSTS_KEY) || '[]');
    } catch {
      return [];
    }
  }

  // Check if a post is liked by the current user
  isLiked(postId: string): boolean {
    return this.getLikedPostIds().includes(postId);
  }

  // Toggle like for a post. Returns the new liked state (true if liked).
  toggleLike(postId: string): boolean {
    try {
      const liked = this.getLikedPostIds();
      const idx = liked.indexOf(postId);
      let nowLiked = false;
      if (idx >= 0) {
        liked.splice(idx, 1);
        nowLiked = false;
      } else {
        liked.push(postId);
        nowLiked = true;
      }
      localStorage.setItem(this.LIKED_POSTS_KEY, JSON.stringify(liked));
      return nowLiked;
    } catch (e) {
      console.error('Error toggling like:', e);
      return false;
    }
  }

  // Apply liked-state adjustments to a set of posts (adds +1 like if liked)
  applyLikesToPosts(posts: LinkedInPost[]): LinkedInPost[] {
    const liked = new Set(this.getLikedPostIds());
    return posts.map(p => liked.has(p.id) ? { ...p, likes: Math.max(0, p.likes + 1) } : p);
  }

  // Apply comment counts (adds local comment count to existing post.comments)
  applyCommentsToPosts(posts: LinkedInPost[]): LinkedInPost[] {
    const all = this.getAllComments();
    return posts.map(p => {
      const postComments: PostComment[] = all[p.id] || [];
      return { ...p, comments: Math.max(0, p.comments + postComments.length) };
    });
  }

  /**
   * Comments Management (persistent)
   */

  // Get all comments map
  private getAllComments(): Record<string, PostComment[]> {
    try {
      return JSON.parse(localStorage.getItem(this.COMMENTS_KEY) || '{}');
    } catch {
      return {};
    }
  }

  // Get comments for a post
  getComments(postId: string): PostComment[] {
    const all = this.getAllComments();
    return all[postId] || [];
  }

  // Add a comment to a post
  addComment(postId: string, comment: PostComment): PostComment[] {
    const all = this.getAllComments();
    const arr = all[postId] || [];
    arr.push(comment);
    all[postId] = arr;
    localStorage.setItem(this.COMMENTS_KEY, JSON.stringify(all));
    return arr;
  }

  /**
   * Search and Filtering
   */

  // Search posts by title, content, or tags
  searchPosts(posts: LinkedInPost[], query: string): LinkedInPost[] {
    if (!query.trim()) return posts;

    const searchTerm = query.toLowerCase();
    return posts.filter(post => 
      post.title.toLowerCase().includes(searchTerm) ||
      post.content.toLowerCase().includes(searchTerm) ||
      post.excerpt.toLowerCase().includes(searchTerm) ||
      post.tags.some(tag => tag.toLowerCase().includes(searchTerm))
    );
  }

  // Filter posts by tag
  filterByTag(posts: LinkedInPost[], tag: string): LinkedInPost[] {
    if (tag === 'all') return posts;
    return posts.filter(post => post.tags.includes(tag));
  }

  // Sort posts by different criteria
  sortPosts(posts: LinkedInPost[], sortBy: 'date' | 'popularity' | 'readTime'): LinkedInPost[] {
    return [...posts].sort((a, b) => {
      switch (sortBy) {
        case 'date':
          return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
        case 'popularity':
          return (b.likes + b.comments) - (a.likes + a.comments);
        case 'readTime':
          return a.readTime - b.readTime;
        default:
          return 0;
      }
    });
  }

  /**
   * Data Export/Import
   */

  // Export all data
  exportData(): string {
    try {
      const data = {
        posts: this.loadPosts(),
        metrics: this.getAllMetrics(),
        favorites: this.getFavorites(),
        cacheInfo: this.getCacheInfo(),
        exportedAt: new Date().toISOString(),
      };

      return JSON.stringify(data, null, 2);
    } catch (error) {
      console.error('Error exporting data:', error);
      throw error;
    }
  }

  // Import data
  importData(jsonData: string): void {
    try {
      const data = JSON.parse(jsonData);
      
      if (data.posts) {
        this.savePosts(data.posts);
      }
      
      if (data.metrics) {
        localStorage.setItem(this.METRICS_KEY, JSON.stringify(data.metrics));
      }
      
      if (data.favorites) {
        localStorage.setItem(this.FAVORITES_KEY, JSON.stringify(data.favorites));
      }

      console.log('Data imported successfully');
    } catch (error) {
      console.error('Error importing data:', error);
      throw error;
    }
  }

  /**
   * Cleanup and Maintenance
   */

  // Clear old metrics (older than 30 days)
  cleanupOldMetrics(): void {
    try {
      const allMetrics = this.getAllMetrics();
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      
      const cleanedMetrics: Record<string, PostMetrics> = {};
      
      Object.entries(allMetrics).forEach(([postId, metrics]) => {
        if (metrics.lastViewed && new Date(metrics.lastViewed) > thirtyDaysAgo) {
          cleanedMetrics[postId] = metrics;
        }
      });

      localStorage.setItem(this.METRICS_KEY, JSON.stringify(cleanedMetrics));
      console.log('Old metrics cleaned up');
    } catch (error) {
      console.error('Error cleaning up metrics:', error);
    }
  }

  // Get storage usage information
  getStorageInfo(): { used: number; available: number; percentage: number } {
    try {
      let used = 0;
      for (let key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          used += localStorage[key].length;
        }
      }

      // Estimate available storage (5MB typical limit)
      const available = 5 * 1024 * 1024; // 5MB in bytes
      const percentage = (used / available) * 100;

      return { used, available, percentage };
    } catch {
      return { used: 0, available: 0, percentage: 0 };
    }
  }

  // Clear all data
  clearAllData(): void {
    this.clearCache();
    localStorage.removeItem(this.METRICS_KEY);
    localStorage.removeItem(this.FAVORITES_KEY);
    localStorage.removeItem(this.USER_POSTS_KEY);
    localStorage.removeItem(this.LIKED_POSTS_KEY);
    localStorage.removeItem(this.COMMENTS_KEY);
    console.log('All data cleared');
  }
}

// Create singleton instance
const postDataManager = new PostDataManager();

export default postDataManager;
export type { LinkedInPost, PostMetrics };
