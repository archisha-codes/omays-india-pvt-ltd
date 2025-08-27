// LinkedIn API Integration Service
// Note: LinkedIn API has restrictions for personal posts. This service provides
// multiple approaches for fetching LinkedIn content.

interface LinkedInConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scope: string[];
}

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

interface LinkedInApiResponse {
  elements: any[];
  paging: {
    start: number;
    count: number;
    links: any[];
  };
}

class LinkedInApiService {
  private config: LinkedInConfig;
  private accessToken: string | null = null;

  constructor(config: LinkedInConfig) {
    this.config = config;
  }

  /**
   * Step 1: Get authorization URL for OAuth flow
   */
  getAuthorizationUrl(): string {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: this.config.scope.join(' '),
      state: this.generateState(), // CSRF protection
    });

    return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
  }

  /**
   * Step 2: Exchange authorization code for access token
   */
  async getAccessToken(authorizationCode: string): Promise<string> {
    const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: authorizationCode,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        redirect_uri: this.config.redirectUri,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to get access token: ${response.statusText}`);
    }

    const data = await response.json();
    this.accessToken = data.access_token;
    return data.access_token;
  }

  /**
   * Fetch posts from LinkedIn organization/company page
   * Note: This requires organization permissions and the posts must be from a company page you manage
   */
  async fetchOrganizationPosts(organizationUrn: string): Promise<LinkedInPost[]> {
    if (!this.accessToken) {
      throw new Error('Access token required. Please authenticate first.');
    }

    try {
      const response = await fetch(
        `https://api.linkedin.com/rest/posts?author=${encodeURIComponent(organizationUrn)}&q=author&count=50&sortBy=LAST_MODIFIED`,
        {
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
            'X-Restli-Protocol-Version': '2.0.0',
            'LinkedIn-Version': '202407',
            'X-RestLi-Method': 'FINDER',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`LinkedIn API error: ${response.status} ${response.statusText}`);
      }

      const data: LinkedInApiResponse = await response.json();
      return this.transformLinkedInPosts(data.elements);
    } catch (error) {
      console.error('Error fetching LinkedIn posts:', error);
      throw error;
    }
  }

  /**
   * Alternative approach: RSS Feed parsing
   * LinkedIn provides RSS feeds for public profiles and company pages
   */
  async fetchPostsViaRSS(linkedinProfileUrl: string): Promise<LinkedInPost[]> {
    try {
      // LinkedIn RSS feed URL format: https://www.linkedin.com/in/[username]/recent-activity/posts/
      const rssUrl = `${linkedinProfileUrl}/recent-activity/posts/`;
      
      // Note: This would require a CORS proxy or backend service
      // For demonstration, we'll use a mock implementation
      console.log('RSS URL:', rssUrl);
      
      // In a real implementation, you would:
      // 1. Use a backend service to fetch the RSS feed
      // 2. Parse the XML/RSS content
      // 3. Transform it to your post format
      
      return this.getMockPosts();
    } catch (error) {
      console.error('Error fetching posts via RSS:', error);
      throw error;
    }
  }

  /**
   * Alternative approach: Web scraping (use with caution and respect rate limits)
   * Note: This should be done server-side and may violate LinkedIn's terms of service
   */
  async fetchPostsViaScraping(profileUrl: string): Promise<LinkedInPost[]> {
    console.warn('Web scraping should be used carefully and may violate LinkedIn ToS');
    
    // This would require a backend service with proper scraping tools
    // For demonstration purposes, returning mock data
    return this.getMockPosts();
  }

  /**
   * Webhook handler for real-time updates
   * LinkedIn can send webhooks when new posts are created (for organization pages)
   */
  async handleWebhook(webhookData: any): Promise<void> {
    try {
      // Process webhook data
      console.log('Processing LinkedIn webhook:', webhookData);
      
      // Extract post information from webhook
      // Update local database/cache
      // Trigger UI updates
      
    } catch (error) {
      console.error('Error processing LinkedIn webhook:', error);
      throw error;
    }
  }

  /**
   * Transform LinkedIn API response to our post format
   */
  private transformLinkedInPosts(linkedinPosts: any[]): LinkedInPost[] {
    return linkedinPosts.map(post => ({
      id: post.id,
      title: this.extractTitle(post.commentary),
      content: post.commentary || '',
      excerpt: this.createExcerpt(post.commentary),
      publishedAt: new Date(post.publishedAt || post.createdAt).toISOString(),
      readTime: this.calculateReadTime(post.commentary),
      likes: 0, // Would need additional API calls to get engagement metrics
      comments: 0,
      views: 0,
      linkedinUrl: `https://www.linkedin.com/feed/update/${post.id}/`,
      author: {
        name: 'Omays Tech', // Would extract from author URN
        title: 'Technology Innovation Leader',
        profileImage: '/src/assets/logo_omays.png'
      },
      media: post.content?.media ? {
        type: this.getMediaType(post.content.media.id),
        url: post.content.media.id, // Would need to resolve actual URL
      } : undefined,
      tags: this.extractTags(post.commentary),
    }));
  }

  /**
   * Utility methods
   */
  private generateState(): string {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }

  private extractTitle(commentary: string): string {
    if (!commentary) return 'Untitled Post';
    
    // Extract first sentence or first 50 characters as title
    const firstSentence = commentary.split('.')[0];
    return firstSentence.length > 50 
      ? firstSentence.substring(0, 50) + '...'
      : firstSentence;
  }

  private createExcerpt(commentary: string): string {
    if (!commentary) return '';
    return commentary.length > 150 
      ? commentary.substring(0, 150) + '...'
      : commentary;
  }

  private calculateReadTime(content: string): number {
    const wordsPerMinute = 200;
    const wordCount = content ? content.split(' ').length : 0;
    return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
  }

  private getMediaType(mediaId: string): 'image' | 'video' | 'document' {
    if (mediaId.includes('image')) return 'image';
    if (mediaId.includes('video')) return 'video';
    return 'document';
  }

  private extractTags(commentary: string): string[] {
    if (!commentary) return [];
    
    // Extract hashtags
    const hashtags = commentary.match(/#\w+/g) || [];
    return hashtags.map(tag => tag.substring(1)); // Remove # symbol
  }

  /**
   * Mock data for development/testing
   */
  private getMockPosts(): LinkedInPost[] {
    return [
      {
        id: 'mock-1',
        title: 'The Future of AI in Software Development',
        content: 'Artificial Intelligence is revolutionizing how we approach software development...',
        excerpt: 'Exploring how AI is transforming the software development landscape.',
        publishedAt: new Date().toISOString(),
        readTime: 5,
        likes: 127,
        comments: 23,
        views: 1250,
        linkedinUrl: 'https://linkedin.com/posts/omays-tech-ai-future',
        author: {
          name: 'Omays Tech',
          title: 'Technology Innovation Leader',
          profileImage: '/src/assets/logo_omays.png'
        },
        tags: ['AI', 'Software Development', 'Technology']
      }
    ];
  }
}

// Configuration for different environments
export const linkedinConfig: LinkedInConfig = {
  clientId: process.env.LINKEDIN_CLIENT_ID || '',
  clientSecret: process.env.LINKEDIN_CLIENT_SECRET || '',
  redirectUri: process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:3000/auth/linkedin/callback',
  scope: [
    'r_organization_social', // Read organization posts
    'w_organization_social', // Write organization posts (if needed)
    // 'r_member_social', // Read member posts (restricted - requires approval)
  ],
};

export default LinkedInApiService;
