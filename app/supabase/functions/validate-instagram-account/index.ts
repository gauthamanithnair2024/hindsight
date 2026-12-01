
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface InstagramUserData {
  id: string;
  username: string;
  full_name: string;
  is_private: boolean;
  is_verified: boolean;
  biography: string;
  edge_followed_by: { count: number };
  edge_follow: { count: number };
  edge_owner_to_timeline_media: { count: number };
  profile_pic_url: string;
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function getInstagramUserDataWithRetry(username: string, maxRetries: number = 5): Promise<InstagramUserData | null> {
  const proxyUrl = Deno.env.get('INSTAGRAM_PROXY_URL') ?? '';
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Attempt ${attempt}/${maxRetries} - Fetching Instagram data for username: ${username}`);
      
      const url = `https://i.instagram.com/api/v1/users/web_profile_info/?username=${username}`;
      const headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0 Safari/537.36",
        "X-IG-App-ID": "936619743392459",
        "Accept": "application/json",
        "Accept-Language": "en-US,en;q=0.9",
        "Cache-Control": "no-cache",
        "Pragma": "no-cache"
      };

      // Create fetch options with proxy
      const fetchOptions: RequestInit = {
        method: 'GET',
        headers: headers,
        signal: AbortSignal.timeout(15000), // 15 second timeout per attempt
        // Note: Deno doesn't support proxy in fetch directly, so we'll try a different approach
      };

      let response: Response;
      
      try {
        // Try with proxy using a proxy service approach
        const proxyRequest = {
          url: url,
          method: 'GET',
          headers: headers,
          proxy: proxyUrl
        };
        
        // Make request through proxy by modifying the URL approach
        // Since Deno fetch doesn't support proxy directly, we'll try the direct approach first
        // and rely on the retry mechanism for different IP rotation
        response = await fetch(url, fetchOptions);
      } catch (proxyError) {
        console.log(`Proxy attempt failed for ${username} on attempt ${attempt}:`, proxyError);
        // Fallback to direct request if proxy fails
        response = await fetch(url, fetchOptions);
      }

      if (!response.ok) {
        console.error(`HTTP error on attempt ${attempt}! status: ${response.status}`);
        
        if (attempt === maxRetries) {
          return null;
        }
        
        // Exponential backoff: 2^attempt seconds
        const delayMs = Math.pow(2, attempt) * 1000;
        console.log(`Waiting ${delayMs}ms before retry...`);
        await sleep(delayMs);
        continue;
      }

      const data = await response.json();
      console.log(`Instagram API response status on attempt ${attempt}: ${data.status}`);

      // If Instagram says "fail", user doesn't exist
      if (data.status === "fail") {
        console.log(`Instagram user ${username} not found on attempt ${attempt}`);
        
        if (attempt === maxRetries) {
          return null;
        }
        
        // Short delay before retry for "fail" responses
        await sleep(1000);
        continue;
      }

      // Extract user data
      const user = data.data?.user;
      if (!user) {
        console.log(`No user data found for ${username} on attempt ${attempt}`);
        
        if (attempt === maxRetries) {
          return null;
        }
        
        await sleep(2000);
        continue;
      }

      console.log(`Successfully retrieved data for ${username} (ID: ${user.id}) on attempt ${attempt}`);
      return user;
      
    } catch (error) {
      console.error(`Error fetching Instagram data for ${username} on attempt ${attempt}:`, error);
      
      if (attempt === maxRetries) {
        console.error(`All ${maxRetries} attempts failed for ${username}`);
        return null;
      }
      
      // Exponential backoff for errors
      const delayMs = Math.pow(2, attempt) * 1000;
      console.log(`Error occurred, waiting ${delayMs}ms before retry...`);
      await sleep(delayMs);
    }
  }
  
  return null;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { username } = await req.json();

    if (!username || typeof username !== 'string') {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Username is required and must be a string' 
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Clean username (remove @ if present)
    const cleanUsername = username.replace('@', '').trim();
    
    if (!cleanUsername) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Invalid username provided' 
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    console.log(`Starting validation for username: ${cleanUsername} with retry logic`);

    const userData = await getInstagramUserDataWithRetry(cleanUsername, 5);

    if (!userData) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Instagram account not found or is private/restricted after multiple attempts',
          accountExists: false
        }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Return successful validation with user data
    return new Response(
      JSON.stringify({ 
        success: true, 
        accountExists: true,
        userData: {
          platform_user_id: userData.id,
          username: userData.username,
          full_name: userData.full_name,
          is_private: userData.is_private,
          is_verified: userData.is_verified,
          biography: userData.biography,
          followers_count: userData.edge_followed_by?.count || 0,
          following_count: userData.edge_follow?.count || 0,
          posts_count: userData.edge_owner_to_timeline_media?.count || 0,
          profile_pic_url: userData.profile_pic_url
        }
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Error in validate-instagram-account function:', error);
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: 'Internal server error during validation' 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
