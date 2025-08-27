import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Calendar, Clock, ExternalLink, Linkedin, Heart, MessageCircle, Eye, RefreshCw, Star, Plus, Image, X, Edit, Share2 } from 'lucide-react';
import postDataManager from '../services/postDataManager';
import { PostSkeletonGrid } from './PostSkeleton';

// Types for LinkedIn post data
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

interface BlogsProps {
  onPostClick?: (postId: string) => void;
}

// Custom hook to handle real-time engagement actions
const useBlogActions = (initialPosts: LinkedInPost[]) => {
  const [posts, setPosts] = useState<LinkedInPost[]>(initialPosts);

  useEffect(() => {
    setPosts(initialPosts);
  }, [initialPosts]);

  const handleLike = useCallback((postId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const nowLiked = postDataManager.toggleLike(postId);
    setPosts(prevPosts =>
      prevPosts.map(post =>
        post.id === postId ? { ...post, likes: post.likes + (nowLiked ? 1 : -1) } : post
      )
    );
  }, []);

  const handleComment = useCallback((postId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const post = posts.find(p => p.id === postId) || null;
    setCommentingPost(post);
    setIsCommentModalOpen(true);
  }, [posts]);

  const handleView = useCallback((postId: string) => {
    setPosts(prevPosts =>
      prevPosts.map(post =>
        post.id === postId ? { ...post, views: post.views + 1 } : post
      )
    );
  }, []);

  return { posts, handleLike, handleComment, handleView, setPosts };
};

const Blogs: React.FC<BlogsProps> = ({ onPostClick }) => {
  const [initialPosts, setInitialPosts] = useState<LinkedInPost[]>([]);
  const { posts, handleLike, handleComment, handleView, setPosts } = useBlogActions(initialPosts);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [favorites, setFavorites] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(true);
  const [nextRefreshTime, setNextRefreshTime] = useState<Date | null>(null);
  const [timeUntilRefresh, setTimeUntilRefresh] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newBlogData, setNewBlogData] = useState({
    title: '',
    content: '',
    excerpt: '',
    tags: '',
    mediaUrl: '',
    mediaFile: null as File | null,
    authorName: 'Omays Tech',
    authorTitle: 'Technology Innovation Leader'
  });
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<LinkedInPost | null>(null);
  const [isCommentModalOpen, setIsCommentModalOpen] = useState(false);
  const [commentingPost, setCommentingPost] = useState<LinkedInPost | null>(null);
  const [newComment, setNewComment] = useState('');

  // Get all unique tags from posts
  const getAllTags = () => {
    const allTags = posts.flatMap(post => post.tags);
    return ['all', ...Array.from(new Set(allTags))];
  };

  // Calculate time ago
  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));

    if (diffInHours < 24) {
      return `${diffInHours}h ago`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays}d ago`;
    }
  };

  // Handle input changes for new blog form
  const handleNewBlogChange = (field: keyof typeof newBlogData, value: string) => {
    setNewBlogData(prev => ({ ...prev, [field]: value }));
  };

  // Handle file upload for new blog
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (file) {
      // Validate file type
      if (!file.type.match('image.*')) {
        alert('Please select an image file (jpg, png, gif)');
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        alert('File size too large (max 5MB)');
        return;
      }

      setNewBlogData(prev => ({ ...prev, mediaFile: file }));

      // Create preview
      const reader = new FileReader();
      reader.onload = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Add new blog post
  const handleAddBlog = () => {
    const { title, content, excerpt, tags, mediaUrl, mediaFile, authorName, authorTitle } = newBlogData;

    if (!title || !content || !excerpt) {
      alert('Please fill in all required fields');
      return;
    }

    const newPost: LinkedInPost = {
      id: `new-${Date.now()}`,
      title,
      content,
      excerpt,
      publishedAt: new Date().toISOString(),
      readTime: Math.ceil(content.split(/\s+/).length / 200), // 200 words per minute
      likes: 0,
      comments: 0,
      views: 0,
      linkedinUrl: 'https://www.linkedin.com/company/omays/',
      author: {
        name: authorName,
        title: authorTitle,
        profileImage: '/src/assets/logo_omays.png'
      },
      tags: tags.split(',').map(tag => tag.trim()).filter(tag => tag),
    };

    // Add media if provided
    if (mediaUrl || imagePreview) {
      newPost.media = {
        type: 'image',
        url: mediaUrl || imagePreview || ''
      };
    }

    // Persist as user post (permanent) and update UI
    postDataManager.addUserPost(newPost);
    setPosts(prev => [newPost, ...prev]);

    // Reset form and close modal
    setNewBlogData({
      title: '',
      content: '',
      excerpt: '',
      tags: '',
      mediaUrl: '',
      mediaFile: null,
      authorName: 'Omays Tech',
      authorTitle: 'Technology Innovation Leader'
    });
    setImagePreview(null);
    setIsAddModalOpen(false);
  };

  // Fetch LinkedIn posts - using mock data for now until LinkedIn API is set up
  const fetchLinkedInPosts = useCallback(async (): Promise<LinkedInPost[]> => {
    setLoading(true);
    setError(null);

    try {
      // First, try to load from cache
      const cachedPosts = postDataManager.loadPosts();
      if (cachedPosts && postDataManager.isCacheValid()) {
        setInitialPosts(cachedPosts);
        const cacheInfo = postDataManager.getCacheInfo();
        setLastUpdated(new Date(cacheInfo.lastUpdated || new Date()));
        setLoading(false);
        return cachedPosts;
      }

      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Use mock data
      const mockPosts: LinkedInPost[] = [/* ... your mock posts ... */];

      // Save to cache and update state
      postDataManager.savePosts(mockPosts);
      setInitialPosts(mockPosts);
      setLastUpdated(new Date());
      setRetryCount(0);
      return mockPosts;
    } catch (error) {
      console.error('Error loading blog posts:', error);
      setRetryCount(prev => prev + 1);
      setError('Unable to load blog posts. Please try again.');
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  // Network status monitoring
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (retryCount > 0) {
        console.log('Back online, retrying...');
        fetchLinkedInPosts();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [retryCount, fetchLinkedInPosts]);

  // Load posts and favorites on component mount
  useEffect(() => {
    fetchLinkedInPosts();
    setFavorites(postDataManager.getFavorites());
  }, [fetchLinkedInPosts]);

  // Auto-refresh posts every 30 minutes
  useEffect(() => {
    if (!autoRefreshEnabled) return;

    const refreshInterval = 30 * 60 * 1000;
    setNextRefreshTime(new Date(Date.now() + refreshInterval));

    const interval = setInterval(() => {
      if (autoRefreshEnabled) {
        console.log('Auto-refreshing LinkedIn posts...');
        handleRefresh();
        setNextRefreshTime(new Date(Date.now() + refreshInterval));
      }
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefreshEnabled]);

  // Countdown timer for next refresh
  useEffect(() => {
    if (!autoRefreshEnabled || !nextRefreshTime) {
      setTimeUntilRefresh('');
      return;
    }

    const updateCountdown = () => {
      const now = new Date();
      const timeLeft = nextRefreshTime.getTime() - now.getTime();

      if (timeLeft <= 0) {
        setTimeUntilRefresh('Refreshing...');
        return;
      }

      const minutes = Math.floor(timeLeft / (1000 * 60));
      const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
      setTimeUntilRefresh(`${minutes}m ${seconds}s`);
    };

    updateCountdown();
    const countdownInterval = setInterval(updateCountdown, 1000);

    return () => clearInterval(countdownInterval);
  }, [autoRefreshEnabled, nextRefreshTime]);

  // 🔥 Fixed refresh (merge posts instead of clearing cache)
  const handleRefresh = async () => {
    try {
      setLoading(true);
      setError(null);

      const userPosts = postDataManager.getUserPosts();
      const latestPosts = await fetchLinkedInPosts();

      const mergedPosts = [
        ...userPosts,
        ...latestPosts.filter(lp => !userPosts.some(up => up.id === lp.id))
      ];

      setInitialPosts(mergedPosts);
      // Save only network posts to expiring cache
      postDataManager.savePosts(latestPosts);
      setLastUpdated(new Date());
    } catch (err) {
      console.error(err);
      setError('Failed to refresh posts.');
    } finally {
      setLoading(false);
    }
  };

  

  const handlePostClick = (post: LinkedInPost) => {
    // Track post view in real-time
    handleView(post.id);

    if (onPostClick) {
      // Navigate to individual post page
      onPostClick(post.id);
    } else {
      // Fallback: open LinkedIn post
      window.open(post.linkedinUrl, '_blank');
    }
  };

  const handleShare = (postId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}/blog/${encodeURIComponent(postId)}`;
    if (navigator.share) {
      navigator.share({ url }).catch(() => navigator.clipboard.writeText(url));
    } else {
      navigator.clipboard.writeText(url);
      alert('Link copied to clipboard');
    }
  };

  const handleToggleFavorite = (postId: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent post click

    if (postDataManager.isFavorite(postId)) {
      postDataManager.removeFromFavorites(postId);
    } else {
      postDataManager.addToFavorites(postId);
    }

    setFavorites(postDataManager.getFavorites());
  };

  const handleDeleteBlog = (postId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (window.confirm('Are you sure you want to delete this blog post?')) {
      const isUser = postDataManager.getUserPosts().some(p => p.id === postId);
      if (isUser) {
        postDataManager.removeUserPost(postId);
      } else {
        // Remove from cached (non-user) posts without touching user posts
        const userIds = new Set(postDataManager.getUserPosts().map(p => p.id));
        const merged = postDataManager.loadPosts() || [];
        const cachedOnly = merged.filter(p => !userIds.has(p.id)).filter(p => p.id !== postId);
        postDataManager.savePosts(cachedOnly);
      }
      setPosts(prev => prev.filter(post => post.id !== postId));
    }
  };

  const handleEditClick = (post: LinkedInPost, event: React.MouseEvent) => {
    event.stopPropagation();
    setEditingPost(post);
    setNewBlogData({
      title: post.title,
      content: post.content,
      excerpt: post.excerpt,
      tags: post.tags.join(', '),
      mediaUrl: post.media?.url || '',
      mediaFile: null,
      authorName: post.author.name,
      authorTitle: post.author.title
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateBlog = () => {
    if (!editingPost) return;
    
    const updatedPost: LinkedInPost = {
      ...editingPost,
      title: newBlogData.title,
      content: newBlogData.content,
      excerpt: newBlogData.excerpt,
      tags: newBlogData.tags.split(',').map(tag => tag.trim()).filter(tag => tag),
      author: {
        name: newBlogData.authorName,
        title: newBlogData.authorTitle,
        profileImage: editingPost.author.profileImage
      }
    };

    if (newBlogData.mediaUrl || imagePreview) {
      updatedPost.media = {
        type: 'image',
        url: newBlogData.mediaUrl || imagePreview || ''
      };
    }

    setPosts(prev => prev.map(post => 
      post.id === editingPost.id ? updatedPost : post
    ));

    // Persist update: user posts permanently, non-user posts into cache
    const isUser = postDataManager.getUserPosts().some(p => p.id === editingPost.id);
    if (isUser) {
      postDataManager.updateUserPost(updatedPost);
    } else {
      const userIds = new Set(postDataManager.getUserPosts().map(p => p.id));
      const merged = postDataManager.loadPosts() || [];
      const cachedOnly = merged.filter(p => !userIds.has(p.id));
      const updatedCached = cachedOnly.map(p => p.id === updatedPost.id ? updatedPost : p);
      postDataManager.savePosts(updatedCached);
    }

    setIsEditModalOpen(false);
    setEditingPost(null);
    resetForm();
  };

  const resetForm = () => {
    setNewBlogData({
      title: '',
      content: '',
      excerpt: '',
      tags: '',
      mediaUrl: '',
      mediaFile: null,
      authorName: 'Omays Tech',
      authorTitle: 'Technology Innovation Leader'
    });
    setImagePreview(null);
  };

  // Apply search and filtering
  const filteredAndSearchedPosts = (() => {
    let result = selectedTag === 'all' ? posts : posts.filter(post => post.tags.includes(selectedTag));

    if (searchQuery.trim()) {
      result = postDataManager.searchPosts(result, searchQuery);
    }

    return result;
  })();

  return (
    <section className="py-16 bg-gradient-to-br from-gray-50 to-blue-50 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center mb-6">
            <Linkedin className="w-12 h-12 text-blue-600 mr-3" />
            <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
              More Blogs
            </h1>
          </div>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto mb-6">
            Stay updated with our latest thoughts on technology, innovation, and industry trends.
            <span className="block text-sm text-blue-600 mt-2 font-medium">
              Currently showing demo content - LinkedIn integration coming soon!
            </span>
          </p>

          {/* Network status indicator */}
          {!isOnline && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-6">
              <div className="flex items-center justify-center">
                <div className="w-3 h-3 bg-orange-500 rounded-full mr-2"></div>
                <span className="text-orange-700 font-medium">You're offline</span>
                <span className="text-orange-600 ml-2">- Showing cached content</span>
              </div>
            </div>
          )}

          {/* Last updated and refresh controls */}
          <div className="flex flex-col items-center space-y-3">
            <div className="flex items-center justify-center space-x-4 text-sm text-gray-500">
              <span>Last updated: {lastUpdated.toLocaleTimeString()}</span>
              <button
                onClick={handleRefresh}
                disabled={loading}
                className="flex items-center space-x-1 px-3 py-1 bg-blue-100 text-blue-600 rounded-full hover:bg-blue-200 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center space-x-1 px-3 py-1 bg-green-100 text-green-600 rounded-full hover:bg-green-200 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Blog</span>
              </button>
            </div>

            {/* Auto-refresh controls */}
            <div className="flex items-center space-x-4 text-sm">
              <label className="flex items-center space-x-2 text-gray-600">
                <input
                  type="checkbox"
                  checked={autoRefreshEnabled}
                  onChange={(e) => setAutoRefreshEnabled(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Auto-refresh every 30 minutes</span>
              </label>

              {autoRefreshEnabled && nextRefreshTime && (
                <span className="text-gray-500">
                  Next refresh: {nextRefreshTime.toLocaleTimeString()}
                  {timeUntilRefresh && (
                    <span className="ml-2 text-blue-600 font-medium">
                      ({timeUntilRefresh})
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tag Filter */}
        <div className="flex flex-wrap justify-center gap-3 mb-12">
          {getAllTags().map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedTag(tag)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ${
                selectedTag === tag
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-lg'
                  : 'bg-white text-gray-600 hover:bg-blue-50 hover:text-blue-600 border border-gray-200'
              }`}
            >
              {tag === 'all' ? 'All Posts' : tag}
            </button>
          ))}
        </div>

        {/* Loading State */}
        {loading && (
          <>
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className="relative">
                  <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-3"></div>
                  <Linkedin className="w-5 h-5 text-blue-600 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" />
                </div>
                <p className="text-gray-600 text-sm">Fetching latest posts...</p>
              </div>
            </div>
            <PostSkeletonGrid count={6} />
          </>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-8 mb-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">⚠️</span>
              </div>
              <h3 className="text-xl font-bold text-red-800 mb-2">Unable to Load Posts</h3>
              <p className="text-red-600 mb-6">{error}</p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  onClick={handleRefresh}
                  disabled={loading}
                  className="flex items-center justify-center px-6 py-3 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                  Try Again
                </button>

                <button
                  onClick={() => {
                    postDataManager.clearCache();
                    handleRefresh();
                  }}
                  className="flex items-center justify-center px-6 py-3 bg-gray-600 text-white rounded-full hover:bg-gray-700 transition-colors"
                >
                  Clear Cache & Retry
                </button>
              </div>

              <div className="mt-6 p-4 bg-red-100 rounded-lg">
                <h4 className="font-medium text-red-800 mb-2">Troubleshooting Tips:</h4>
                <ul className="text-sm text-red-700 text-left space-y-1">
                  <li>• Check your internet connection</li>
                  <li>• Try refreshing the page</li>
                  <li>• Clear your browser cache</li>
                  <li>• Contact support if the issue persists</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Posts Grid */}
        {!loading && !error && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredAndSearchedPosts.map((post) => (
              <article
                key={post.id}
                className="bg-white rounded-2xl shadow-lg hover:shadow-xl hover:shadow-blue-500/25 transition-all duration-300 hover:-translate-y-2 cursor-pointer border border-gray-100 hover:border-blue-400/50 overflow-hidden"
                onClick={() => handlePostClick(post)}
              >
                {/* Post Media */}
                {post.media && (
                  <div className="relative overflow-hidden">
                    <img
                      src={post.media.url}
                      alt={post.title}
                      className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-4 right-4 flex space-x-2">
                      <button
                        onClick={(e) => handleToggleFavorite(post.id, e)}
                        className="bg-white/90 backdrop-blur-sm rounded-full p-2 hover:bg-white transition-colors"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            postDataManager.isFavorite(post.id)
                              ? 'text-yellow-500 fill-current'
                              : 'text-gray-400'
                          }`}
                        />
                      </button>
                      <button
                        onClick={(e) => handleDeleteBlog(post.id, e)}
                        className="bg-white/90 backdrop-blur-sm rounded-full p-2 hover:bg-red-100 transition-colors"
                        title="Delete Blog"
                      >
                        <X className="w-4 h-4 text-red-500" />
                      </button>
                      <div className="bg-white/90 backdrop-blur-sm rounded-full p-2">
                        <Linkedin className="w-4 h-4 text-blue-600" />
                      </div>
                      <button
                        onClick={(e) => handleEditClick(post, e)}
                        className="bg-white/90 backdrop-blur-sm rounded-full p-2 hover:bg-blue-100 transition-colors"
                        title="Edit Blog"
                      >
                        <Edit className="w-4 h-4 text-blue-500" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Post Content */}
                <div className="p-6">
                  {/* Author Info */}
                  <div className="flex items-center mb-4">
                    <img
                      src={post.author.profileImage}
                      alt={post.author.name}
                      className="w-10 h-10 rounded-full mr-3"
                    />
                    <div>
                      <h4 className="font-medium text-gray-900">{post.author.name}</h4>
                      <p className="text-sm text-gray-500">{post.author.title}</p>
                    </div>
                  </div>

                  {/* Post Title */}
                  <h3 className="text-xl font-bold text-gray-900 mb-3 line-clamp-2">
                    {post.title}
                  </h3>

                  {/* Post Excerpt */}
                  <p className="text-gray-600 mb-4 line-clamp-3">
                    {post.excerpt}
                  </p>

                  {/* Post Meta */}
                  <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span>{getTimeAgo(post.publishedAt)}</span>
                      </div>
                      <div className="flex items-center">
                        <Clock className="w-4 h-4 mr-1" />
                        <span>{post.readTime} min read</span>
                      </div>
                    </div>
                  </div>

                  {/* Engagement Stats */}
                  <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                    <div className="flex items-center space-x-4">
                      <button className="flex items-center" onClick={(e) => handleLike(post.id, e)}>
                        <Heart className={`w-4 h-4 mr-1 ${postDataManager.isLiked(post.id) ? 'text-red-500' : 'text-gray-500'}`} />
                        <span className="mr-1">{post.likes}</span>
                        <span className="text-xs text-gray-500">{postDataManager.isLiked(post.id) ? 'Unlike' : 'Like'}</span>
                      </button>
                      <button className="flex items-center" onClick={(e) => handleComment(post.id, e)}>
                        <MessageCircle className="w-4 h-4 mr-1" />
                        <span>{post.comments}</span>
                      </button>
                      <div className="flex items-center">
                        <Eye className="w-4 h-4 mr-1" />
                        <span>{post.views}</span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <button onClick={(e) => handleShare(post.id, e)} title="Share">
                        <Share2 className="w-4 h-4" />
                      </button>
                      <ExternalLink className="w-4 h-4" />
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-2">
                    {post.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                    {post.tags.length > 3 && (
                      <span className="px-2 py-1 bg-gray-100 text-gray-500 text-xs rounded-full">
                        +{post.tags.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredAndSearchedPosts.length === 0 && (
          <div className="text-center py-16">
            <Linkedin className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-gray-900 mb-2">No posts found</h3>
            <p className="text-gray-600">
              {searchQuery.trim()
                ? `No posts found matching "${searchQuery}".`
                : selectedTag === 'all'
                  ? 'No LinkedIn posts available at the moment.'
                  : `No posts found with the tag "${selectedTag}".`}
            </p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4 mr-1 inline" />
              Create First Post
            </button>
          </div>
        )}

        {/* Call to Action */}
        <div className="mt-16 text-center">
          <div className="bg-gradient-to-r from-blue-600 to-violet-600 rounded-2xl p-8 text-white">
            <h3 className="text-2xl font-bold mb-4">Stay Connected</h3>
            <p className="text-blue-100 mb-6">
              Follow us on LinkedIn for real-time updates and insights into the latest technology trends.
            </p>
            <a
              href="https://www.linkedin.com/company/omays/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-6 py-3 bg-white text-blue-600 rounded-full font-medium hover:bg-blue-50 transition-colors"
            >
              <Linkedin className="w-5 h-5 mr-2" />
              Follow on LinkedIn
            </a>
          </div>
        </div>
      </div>

      {/* Add Blog Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-800 flex items-center">
                  <Plus className="w-6 h-6 mr-2 text-blue-600" />
                  Create New Blog Post
                </h2>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={newBlogData.title}
                    onChange={(e) => handleNewBlogChange('title', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter blog title"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
                  <textarea
                    value={newBlogData.content}
                    onChange={(e) => handleNewBlogChange('content', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[150px]"
                    placeholder="Write your blog content here..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Excerpt</label>
                  <textarea
                    value={newBlogData.excerpt}
                    onChange={(e) => handleNewBlogChange('excerpt', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Short summary of your blog"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma separated)</label>
                  <input
                    type="text"
                    value={newBlogData.tags}
                    onChange={(e) => handleNewBlogChange('tags', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g., AI, Technology, Innovation"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Featured Image</label>

                  {/* Image Preview */}
                  {(imagePreview || newBlogData.mediaUrl) && (
                    <div className="mb-4">
                      <div className="relative">
                        <img
                          src={imagePreview || newBlogData.mediaUrl}
                          alt="Preview"
                          className="max-h-60 w-full object-contain border rounded-lg"
                        />
                        <button
                          onClick={() => {
                            setImagePreview(null);
                            setNewBlogData(prev => ({ ...prev, mediaUrl: '', mediaFile: null }));
                          }}
                          className="absolute top-2 right-2 bg-white rounded-full p-1 shadow-md hover:bg-gray-100"
                        >
                          <X className="w-5 h-5 text-gray-700" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Upload from URL */}
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Image URL</label>
                      <div className="flex">
                        <input
                          type="text"
                          value={newBlogData.mediaUrl}
                          onChange={(e) => handleNewBlogChange('mediaUrl', e.target.value)}
                          className="flex-1 px-4 py-2 border border-gray-300 rounded-l-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="https://example.com/image.jpg"
                        />
                        <button
                          onClick={() => setImagePreview(newBlogData.mediaUrl)}
                          className="px-4 bg-gray-200 text-gray-700 rounded-r-lg hover:bg-gray-300"
                        >
                          Preview
                        </button>
                      </div>
                    </div>

                    {/* Upload from computer */}
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Upload from Computer</label>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 hover:bg-gray-100"
                      >
                        <Image className="w-5 h-5 mr-2 text-gray-500" />
                        <span>Choose File</span>
                        <input
                          type="file"
                          ref={fileInputRef}
                          className="hidden"
                          accept="image/*"
                          onChange={handleFileChange}
                        />
                      </button>
                      {newBlogData.mediaFile && (
                        <p className="mt-1 text-xs text-gray-500 truncate">
                          Selected: {newBlogData.mediaFile.name}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Supported formats: JPG, PNG, GIF. Max size: 5MB
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Author Name</label>
                    <input
                      type="text"
                      value={newBlogData.authorName}
                      onChange={(e) => handleNewBlogChange('authorName', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Author name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Author Title</label>
                    <input
                      type="text"
                      value={newBlogData.authorTitle}
                      onChange={(e) => handleNewBlogChange('authorTitle', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Author title"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddBlog}
                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Publish Blog
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Comment Modal */}
      {isCommentModalOpen && commentingPost && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setIsCommentModalOpen(false)}>
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold">Add Comment</h2>
                <button onClick={() => setIsCommentModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <p className="text-sm text-gray-600 mb-2">{commentingPost.title}</p>
              <textarea
                className="w-full border rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[100px]"
                placeholder="Write your comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
              />
              <div className="flex justify-end mt-4 space-x-2">
                <button className="px-4 py-2 border rounded-lg" onClick={() => setIsCommentModalOpen(false)}>Cancel</button>
                <button
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  onClick={() => {
                    if (!newComment.trim() || !commentingPost) return;
                    postDataManager.addComment(commentingPost.id, {
                      id: `c-${Date.now()}`,
                      text: newComment.trim(),
                      createdAt: new Date().toISOString()
                    } as any);
                    setPosts(prev => prev.map(p => p.id === commentingPost.id ? { ...p, comments: p.comments + 1 } : p));
                    setNewComment('');
                    setIsCommentModalOpen(false);
                  }}
                >
                  Post Comment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Blog Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-800 flex items-center">
                  <Edit className="w-6 h-6 mr-2 text-blue-600" />
                  Edit Blog Post
                </h2>
                <button
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingPost(null);
                    resetForm();
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={newBlogData.title}
                    onChange={(e) => handleNewBlogChange('title', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter blog title"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
                  <textarea
                    value={newBlogData.content}
                    onChange={(e) => handleNewBlogChange('content', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[150px]"
                    placeholder="Write your blog content here..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Excerpt</label>
                  <textarea
                    value={newBlogData.excerpt}
                    onChange={(e) => handleNewBlogChange('excerpt', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Short summary of your blog"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma separated)</label>
                  <input
                    type="text"
                    value={newBlogData.tags}
                    onChange={(e) => handleNewBlogChange('tags', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g., AI, Technology, Innovation"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Featured Image</label>

                  {/* Image Preview */}
                  {(imagePreview || newBlogData.mediaUrl) && (
                    <div className="mb-4">
                      <div className="relative">
                        <img
                          src={imagePreview || newBlogData.mediaUrl}
                          alt="Preview"
                          className="max-h-60 w-full object-contain border rounded-lg"
                        />
                        <button
                          onClick={() => {
                            setImagePreview(null);
                            setNewBlogData(prev => ({ ...prev, mediaUrl: '', mediaFile: null }));
                          }}
                          className="absolute top-2 right-2 bg-white rounded-full p-1 shadow-md hover:bg-gray-100"
                        >
                          <X className="w-5 h-5 text-gray-700" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Upload from URL */}
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Image URL</label>
                      <div className="flex">
                        <input
                          type="text"
                          value={newBlogData.mediaUrl}
                          onChange={(e) => handleNewBlogChange('mediaUrl', e.target.value)}
                          className="flex-1 px-4 py-2 border border-gray-300 rounded-l-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="https://example.com/image.jpg"
                        />
                        <button
                          onClick={() => setImagePreview(newBlogData.mediaUrl)}
                          className="px-4 bg-gray-200 text-gray-700 rounded-r-lg hover:bg-gray-300"
                        >
                          Preview
                        </button>
                      </div>
                    </div>

                    {/* Upload from computer */}
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Upload from Computer</label>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 hover:bg-gray-100"
                      >
                        <Image className="w-5 h-5 mr-2 text-gray-500" />
                        <span>Choose File</span>
                        <input
                          type="file"
                          ref={fileInputRef}
                          className="hidden"
                          accept="image/*"
                          onChange={handleFileChange}
                        />
                      </button>
                      {newBlogData.mediaFile && (
                        <p className="mt-1 text-xs text-gray-500 truncate">
                          Selected: {newBlogData.mediaFile.name}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Supported formats: JPG, PNG, GIF. Max size: 5MB
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Author Name</label>
                    <input
                      type="text"
                      value={newBlogData.authorName}
                      onChange={(e) => handleNewBlogChange('authorName', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Author name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Author Title</label>
                    <input
                      type="text"
                      value={newBlogData.authorTitle}
                      onChange={(e) => handleNewBlogChange('authorTitle', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Author title"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    onClick={() => {
                      setIsEditModalOpen(false);
                      setEditingPost(null);
                      resetForm();
                    }}
                    className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleUpdateBlog}
                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Update Blog
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default Blogs;