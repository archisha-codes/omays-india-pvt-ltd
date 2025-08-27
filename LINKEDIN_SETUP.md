# LinkedIn API Integration Setup Guide

This guide will help you set up LinkedIn API integration to automatically fetch and display LinkedIn posts in your website's blog section.

## Overview

The system consists of:
1. **Frontend Blog Component** - Displays LinkedIn posts with auto-refresh
2. **Backend API Service** - Handles LinkedIn API authentication and data fetching
3. **LinkedIn Developer App** - Provides API access credentials

## Prerequisites

- LinkedIn Developer Account
- Node.js 16+ installed
- Company/Organization LinkedIn page (for posting content)

## Step 1: Create LinkedIn Developer Application

1. Go to [LinkedIn Developers](https://www.linkedin.com/developers/)
2. Click "Create App"
3. Fill in the required information:
   - **App name**: Your app name (e.g., "Omays Blog Integration")
   - **LinkedIn Page**: Select your company page
   - **Privacy policy URL**: Your website's privacy policy
   - **App logo**: Upload your company logo

4. In the "Products" tab, request access to:
   - **Share on LinkedIn** (for basic posting)
   - **Marketing Developer Platform** (for organization posts)

5. In the "Auth" tab, add redirect URLs:
   - Development: `http://localhost:3001/auth/linkedin/callback`
   - Production: `https://yourdomain.com/auth/linkedin/callback`

6. Note down your **Client ID** and **Client Secret**

## Step 2: Get Organization URN

1. Use LinkedIn's API to find your organization URN:
   ```bash
   curl -X GET 'https://api.linkedin.com/v2/organizations?q=vanityName&vanityName=YOUR_COMPANY_VANITY_NAME' \
   -H 'Authorization: Bearer YOUR_ACCESS_TOKEN'
   ```

2. Or find it in your LinkedIn company page URL:
   - URL: `https://www.linkedin.com/company/your-company/`
   - The number at the end is your organization ID
   - URN format: `urn:li:organization:YOUR_COMPANY_ID`

## Step 3: Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd project/backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create environment file:
   ```bash
   cp ../.env.example .env
   ```

4. Update `.env` with your LinkedIn credentials:
   ```env
   LINKEDIN_CLIENT_ID=your_client_id_here
   LINKEDIN_CLIENT_SECRET=your_client_secret_here
   LINKEDIN_REDIRECT_URI=http://localhost:3001/auth/linkedin/callback
   LINKEDIN_ORGANIZATION_URN=urn:li:organization:your_company_id
   ```

5. Start the backend server:
   ```bash
   npm run dev
   ```

## Step 4: Frontend Setup

1. Update your frontend environment:
   ```bash
   # In project root
   echo "VITE_API_BASE_URL=http://localhost:3001" >> .env
   ```

2. The blog component is already integrated and will automatically:
   - Fetch posts from the backend API
   - Display cached posts for fast loading
   - Auto-refresh every 30 minutes
   - Handle loading and error states

## Step 5: Authentication Flow

1. Start both frontend and backend servers
2. Navigate to the blog section in your website
3. If no posts are available, you'll need to authenticate:
   - Visit: `http://localhost:3001/auth/linkedin`
   - Login with your LinkedIn account
   - Grant permissions to your app
   - You'll be redirected back to your website

## Step 6: Testing

1. **Health Check**: Visit `http://localhost:3001/api/health`
2. **Manual Refresh**: Use the refresh button in the blog section
3. **API Endpoint**: Test `http://localhost:3001/api/linkedin/posts`

## Production Deployment

### Backend Deployment

1. Deploy to your preferred platform (Heroku, AWS, DigitalOcean, etc.)
2. Update environment variables with production values
3. Update LinkedIn app redirect URI to production URL

### Frontend Configuration

1. Update `VITE_API_BASE_URL` to your production backend URL
2. Build and deploy your frontend

### LinkedIn App Configuration

1. Update redirect URIs in LinkedIn Developer Console
2. Add production domain to authorized domains

## API Limitations & Alternatives

### LinkedIn API Restrictions

- **Personal Posts**: LinkedIn heavily restricts access to personal profile posts
- **Organization Posts**: Requires company page admin access
- **Rate Limits**: 500 requests per day for most endpoints
- **Approval Required**: Some permissions require LinkedIn approval

### Alternative Approaches

1. **RSS Feeds** (Limited):
   ```javascript
   // LinkedIn provides limited RSS feeds for public profiles
   const rssUrl = 'https://www.linkedin.com/in/username/recent-activity/posts/';
   ```

2. **Manual Content Management**:
   - Create posts on LinkedIn
   - Manually add them to your website
   - Use the same content structure

3. **Third-party Services**:
   - Buffer API
   - Hootsuite API
   - Zapier integrations

## Troubleshooting

### Common Issues

1. **"Access token expired"**:
   - Re-authenticate via `/auth/linkedin`
   - Check token expiration handling

2. **"Organization URN not found"**:
   - Verify you're an admin of the LinkedIn company page
   - Double-check the organization URN format

3. **CORS errors**:
   - Ensure backend is running on correct port
   - Check CORS configuration in backend

4. **No posts returned**:
   - Verify organization has published posts
   - Check API permissions and scopes

### Debug Mode

Enable debug logging in backend:
```javascript
// Add to server.js
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`, req.query);
  next();
});
```

## Security Considerations

1. **Environment Variables**: Never commit API keys to version control
2. **HTTPS**: Use HTTPS in production for OAuth callbacks
3. **Rate Limiting**: Implement rate limiting for API endpoints
4. **Token Storage**: Use secure storage for access tokens in production
5. **Webhook Verification**: Verify webhook signatures from LinkedIn

## Monitoring & Maintenance

1. **Logs**: Monitor backend logs for API errors
2. **Cache**: Monitor cache hit rates and performance
3. **Tokens**: Set up alerts for token expiration
4. **API Limits**: Track API usage against LinkedIn limits

## Support

For issues with:
- **LinkedIn API**: Check [LinkedIn Developer Documentation](https://docs.microsoft.com/en-us/linkedin/)
- **This Integration**: Review the code comments and error logs
- **OAuth Flow**: Verify redirect URIs and app configuration
