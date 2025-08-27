import React, { useEffect, useState } from 'react';
import { Calendar, Clock, ArrowLeft, ExternalLink, Linkedin, Heart, MessageCircle, Eye, Share2, Star } from 'lucide-react';
import postDataManager from '../services/postDataManager';
import SEOHead from './SEOHead';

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

interface BlogPostProps {
  postId: string;
  onBack: () => void;
}

const BlogPost: React.FC<BlogPostProps> = ({ postId, onBack }) => {
  const [post, setPost] = useState<LinkedInPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [timeSpent, setTimeSpent] = useState(0);

  useEffect(() => {
    const loadPost = async () => {
      setLoading(true);
      setError(null);

      try {
        // Load all posts from cache or API
        const cachedPosts = postDataManager.loadPosts();
        if (cachedPosts) {
          const foundPost = cachedPosts.find(p => p.id === postId);
          if (foundPost) {
            setPost(foundPost);
            setIsFavorite(postDataManager.isFavorite(postId));
            
            // Track post view
            postDataManager.trackPostView(postId);
          } else {
            setError('Post not found');
          }
        } else {
          setError('No posts available. Please refresh the blog page.');
        }
      } catch (err) {
        setError('Failed to load post');
        console.error('Error loading post:', err);
      } finally {
        setLoading(false);
      }
    };

    loadPost();
  }, [postId]);

  // Track time spent on post
  useEffect(() => {
    const startTime = Date.now();
    
    const trackTime = () => {
      const timeSpentMs = Date.now() - startTime;    //Math.floor rounds down to the nearest whole number
      const timeSpentSeconds = Math.floor(timeSpentMs / 1000);       //Converts milliseconds into seconds.
      setTimeSpent(timeSpentSeconds);
      
      if (timeSpentSeconds > 5) { // Only track if spent more than 5 seconds
        postDataManager.trackTimeSpent(postId, timeSpentSeconds);
      }
    };

    const interval = setInterval(trackTime, 1000);
    
    return () => {
      clearInterval(interval);
      trackTime(); // Final tracking on unmount
    };
  }, [postId]);

  const handleToggleFavorite = () => {
    if (isFavorite) {
      postDataManager.removeFromFavorites(postId);
    } else {
      postDataManager.addToFavorites(postId);
    }
    setIsFavorite(!isFavorite);
  };

  const handleShare = async () => {
    const shareData = {
      title: post?.title || 'LinkedIn Post',
      text: post?.excerpt || '',
      url: window.location.href,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log('Error sharing:', err);
      }
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(window.location.href);
      alert('Link copied to clipboard!');
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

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

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center py-16">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600">Loading post...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <button
            onClick={onBack}
            className="flex items-center text-blue-600 hover:text-blue-700 mb-8"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Blog
          </button>
          
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <div className="flex items-center">
              <div className="text-red-600 mr-3">⚠️</div>
              <div>
                <h3 className="text-red-800 font-medium">Post Not Found</h3>
                <p className="text-red-600 text-sm mt-1">{error}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <SEOHead
        title={`${post.title} - Omays Tech Blog`}
        description={post.excerpt}
        image={post.media?.url}
        type="article"
        publishedTime={post.publishedAt}
        author={post.author.name}
        tags={post.tags}
      />

      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back button */}
        <button
          onClick={onBack}
          className="flex items-center text-blue-600 hover:text-blue-700 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Blog
        </button>

        {/* Post content */}
        <article className="bg-white rounded-2xl shadow-lg overflow-hidden">
          {/* Post header */}
          <div className="p-8 border-b border-gray-100">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center">
                <img
                  src={post.author.profileImage}
                  alt={post.author.name}
                  className="w-12 h-12 rounded-full mr-4"
                />
                <div>
                  <h3 className="font-semibold text-gray-900">{post.author.name}</h3>
                  <p className="text-sm text-gray-500">{post.author.title}</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleToggleFavorite}
                  className="p-2 rounded-full hover:bg-gray-100 transition-colors"
                >
                  <Star 
                    className={`w-5 h-5 ${
                      isFavorite ? 'text-yellow-500 fill-current' : 'text-gray-400'
                    }`} 
                  />
                </button>
                <button
                  onClick={handleShare}
                  className="p-2 rounded-full hover:bg-gray-100 transition-colors"
                >
                  <Share2 className="w-5 h-5 text-gray-400" />
                </button>
                <a
                  href={post.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-full hover:bg-gray-100 transition-colors"
                >
                  <ExternalLink className="w-5 h-5 text-gray-400" />
                </a>
              </div>
            </div>

            <h1 className="text-3xl font-bold text-gray-900 mb-4">{post.title}</h1>
            
            <div className="flex items-center space-x-6 text-sm text-gray-500">
              <div className="flex items-center">
                <Calendar className="w-4 h-4 mr-1" />
                <span>{formatDate(post.publishedAt)}</span>
              </div>
              <div className="flex items-center">
                <Clock className="w-4 h-4 mr-1" />
                <span>{post.readTime} min read</span>
              </div>
              <span>{getTimeAgo(post.publishedAt)}</span>
            </div>
          </div>

          {/* Post media */}
          {post.media && (
            <div className="relative">
              <img
                src={post.media.url}
                alt={post.title}
                className="w-full h-64 md:h-96 object-cover"
              />
            </div>
          )}

          {/* Post content */}
          <div className="p-8">
            <div className="prose prose-lg max-w-none">
              <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                {post.content}
              </p>
            </div>

            {/* Tags */}
            <div className="flex flex-wrap gap-2 mt-8 pt-8 border-t border-gray-100">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 bg-blue-50 text-blue-600 text-sm rounded-full"
                >
                  #{tag}
                </span>
              ))}
            </div>

            {/* Engagement stats */}
            <div className="flex items-center justify-between mt-8 pt-8 border-t border-gray-100">
              <div className="flex items-center space-x-6 text-sm text-gray-500">
                <div className="flex items-center">
                  <Heart className="w-4 h-4 mr-1" />
                  <span>{post.likes} likes</span>
                </div>
                <div className="flex items-center">
                  <MessageCircle className="w-4 h-4 mr-1" />
                  <span>{post.comments} comments</span>
                </div>
                <div className="flex items-center">
                  <Eye className="w-4 h-4 mr-1" />
                  <span>{post.views} views</span>
                </div>
              </div>
              
              <a
                href={post.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors"
              >
                <Linkedin className="w-4 h-4 mr-2" />
                View on LinkedIn
              </a>
            </div>
          </div>
        </article>

        {/* Reading time tracker */}
        {timeSpent > 0 && (
          <div className="mt-4 text-center text-sm text-gray-500">
            Reading time: {Math.floor(timeSpent / 60)}m {timeSpent % 60}s
          </div>
        )}
        </div>
      </div>
    </>
  );
};

export default BlogPost;
