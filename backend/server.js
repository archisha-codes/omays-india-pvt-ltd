// Backend server for LinkedIn API integration
// This handles CORS issues, API authentication, and data caching

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const NodeCache = require('node-cache');
const cron = require('node-cron');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Cache for storing LinkedIn posts (30 minutes default)
const cache = new NodeCache({ stdTTL: 30 * 60 });

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// LinkedIn API configuration
const linkedinConfig = {
  clientId: process.env.LINKEDIN_CLIENT_ID,
  clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
  redirectUri: process.env.LINKEDIN_REDIRECT_URI,
  organizationUrn: process.env.LINKEDIN_ORGANIZATION_URN,
};

// Store access tokens (in production, use a proper database)
let accessToken = null;

/**
 * OAuth Routes
 */

// Step 1: Redirect to LinkedIn for authorization
app.get('/auth/linkedin', (req, res) => {
  const state = Math.random().toString(36).substring(2, 15);
  const scope = 'r_organization_social w_organization_social';
  
  const authUrl = `https://www.linkedin.com/oauth/v2/authorization?` +
    `response_type=code&` +
    `client_id=${linkedinConfig.clientId}&` +
    `redirect_uri=${encodeURIComponent(linkedinConfig.redirectUri)}&` +
    `scope=${encodeURIComponent(scope)}&` +
    `state=${state}`;
  
  res.redirect(authUrl);
});

// Step 2: Handle OAuth callback
app.get('/auth/linkedin/callback', async (req, res) => {
  const { code, state, error } = req.query;
  
  if (error) {
    return res.status(400).json({ error: 'Authorization failed', details: error });
  }
  
  try {
    // Exchange code for access token
    const tokenResponse = await axios.post('https://www.linkedin.com/oauth/v2/accessToken', {
      grant_type: 'authorization_code',
      code,
      client_id: linkedinConfig.clientId,
      client_secret: linkedinConfig.clientSecret,
      redirect_uri: linkedinConfig.redirectUri,
    }, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
    
    accessToken = tokenResponse.data.access_token;
    
    // Redirect to frontend with success
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}?auth=success`);
  } catch (error) {
    console.error('Token exchange error:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to exchange code for token' });
  }
});

/**
 * API Routes
 */

// Get LinkedIn posts
app.get('/api/linkedin/posts', async (req, res) => {
  try {
    // Check cache first
    const cachedPosts = cache.get('linkedin_posts');
    if (cachedPosts) {
      return res.json({
        posts: cachedPosts,
        cached: true,
        lastUpdated: cache.get('last_updated'),
      });
    }
    
    // Fetch fresh data
    const posts = await fetchLinkedInPosts();
    
    // Cache the results
    cache.set('linkedin_posts', posts);
    cache.set('last_updated', new Date().toISOString());
    
    res.json({
      posts,
      cached: false,
      lastUpdated: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    res.status(500).json({ 
      error: 'Failed to fetch LinkedIn posts',
      details: error.message 
    });
  }
});

// Refresh posts manually
app.post('/api/linkedin/refresh', async (req, res) => {
  try {
    // Clear cache
    cache.del('linkedin_posts');
    cache.del('last_updated');
    
    // Fetch fresh data
    const posts = await fetchLinkedInPosts();
    
    // Cache the results
    cache.set('linkedin_posts', posts);
    cache.set('last_updated', new Date().toISOString());
    
    res.json({
      posts,
      refreshed: true,
      lastUpdated: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error refreshing posts:', error);
    res.status(500).json({ 
      error: 'Failed to refresh LinkedIn posts',
      details: error.message 
    });
  }
});

// Webhook endpoint for LinkedIn notifications
app.post('/api/webhooks/linkedin', (req, res) => {
  try {
    console.log('LinkedIn webhook received:', req.body);
    
    // Verify webhook signature (implement based on LinkedIn's webhook documentation)
    // const signature = req.headers['x-linkedin-signature'];
    // if (!verifyWebhookSignature(req.body, signature)) {
    //   return res.status(401).json({ error: 'Invalid signature' });
    // }
    
    // Clear cache to force refresh on next request
    cache.del('linkedin_posts');
    cache.del('last_updated');
    
    res.status(200).json({ message: 'Webhook processed successfully' });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({ error: 'Failed to process webhook' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    hasAccessToken: !!accessToken,
    cacheStats: cache.getStats(),
  });
});

/**
 * Helper Functions
 */

async function fetchLinkedInPosts() {
  if (!accessToken) {
    throw new Error('No access token available. Please authenticate first.');
  }
  
  if (!linkedinConfig.organizationUrn) {
    throw new Error('Organization URN not configured');
  }
  
  try {
    const response = await axios.get(
      `https://api.linkedin.com/rest/posts?author=${encodeURIComponent(linkedinConfig.organizationUrn)}&q=author&count=50&sortBy=LAST_MODIFIED`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Restli-Protocol-Version': '2.0.0',
          'LinkedIn-Version': '202407',
          'X-RestLi-Method': 'FINDER',
        },
      }
    );
    
    return transformLinkedInPosts(response.data.elements || []);
  } catch (error) {
    if (error.response?.status === 401) {
      accessToken = null; // Clear invalid token
      throw new Error('Access token expired. Please re-authenticate.');
    }
    throw error;
  }
}

function transformLinkedInPosts(linkedinPosts) {
  return linkedinPosts.map(post => ({
    id: post.id,
    title: extractTitle(post.commentary),
    content: post.commentary || '',
    excerpt: createExcerpt(post.commentary),
    publishedAt: new Date(post.publishedAt || post.createdAt).toISOString(),
    readTime: calculateReadTime(post.commentary),
    likes: 0, // Would need additional API calls
    comments: 0,
    views: 0,
    linkedinUrl: `https://www.linkedin.com/feed/update/${post.id}/`,
    author: {
      name: 'Omays Tech',
      title: 'Technology Innovation Leader',
      profileImage: '/src/assets/logo_omays.png'
    },
    media: post.content?.media ? {
      type: getMediaType(post.content.media.id),
      url: post.content.media.id,
    } : undefined,
    tags: extractTags(post.commentary),
  }));
}

function extractTitle(commentary) {
  if (!commentary) return 'Untitled Post';
  const firstSentence = commentary.split('.')[0];
  return firstSentence.length > 50 
    ? firstSentence.substring(0, 50) + '...'
    : firstSentence;
}

function createExcerpt(commentary) {
  if (!commentary) return '';
  return commentary.length > 150 
    ? commentary.substring(0, 150) + '...'
    : commentary;
}

function calculateReadTime(content) {
  const wordsPerMinute = 200;
  const wordCount = content ? content.split(' ').length : 0;
  return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
}

function getMediaType(mediaId) {
  if (mediaId.includes('image')) return 'image';
  if (mediaId.includes('video')) return 'video';
  return 'document';
}

function extractTags(commentary) {
  if (!commentary) return [];
  const hashtags = commentary.match(/#\w+/g) || [];
  return hashtags.map(tag => tag.substring(1));
}

/**
 * Scheduled Tasks
 */

// Auto-refresh posts every 30 minutes
cron.schedule('*/30 * * * *', async () => {
  console.log('Auto-refreshing LinkedIn posts...');
  try {
    if (accessToken) {
      const posts = await fetchLinkedInPosts();
      cache.set('linkedin_posts', posts);
      cache.set('last_updated', new Date().toISOString());
      console.log(`Refreshed ${posts.length} posts`);
    }
  } catch (error) {
    console.error('Auto-refresh error:', error.message);
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`LinkedIn API server running on port ${PORT}`);
  console.log(`OAuth URL: http://localhost:${PORT}/auth/linkedin`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});

module.exports = app;
