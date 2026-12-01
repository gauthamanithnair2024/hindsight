import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Types for CSV data
interface UserRow {
  full_name: string;
  email: string;
  username?: string;
  platform?: string;
  subscription_status?: string;
  subscription_end_date?: string;
  max_accounts?: string;
}

interface ProcessedUser {
  full_name: string;
  email: string;
  username?: string;
  platform?: string;
  subscription_status: string;
  subscription_end_date?: string;
  max_accounts: number;
}

function parseCSV(csvText: string): UserRow[] {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) {
    throw new Error('CSV must have at least a header row and one data row');
  }

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));
  const rows: UserRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
    const row: any = {};
    
    headers.forEach((header, index) => {
      if (values[index]) {
        row[header] = values[index];
      }
    });
    
    rows.push(row);
  }

  return rows;
}

function validateAndProcessUser(row: UserRow): ProcessedUser {
  // Validate required fields
  if (!row.full_name || !row.email) {
    throw new Error(`Missing required fields (full_name, email) in row: ${JSON.stringify(row)}`);
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(row.email)) {
    throw new Error(`Invalid email format: ${row.email}`);
  }

  // Process subscription status
  const validStatuses = ['active', 'inactive', 'cancelled', 'expired'];
  const subscriptionStatus = row.subscription_status?.toLowerCase() || 'inactive';
  if (!validStatuses.includes(subscriptionStatus)) {
    throw new Error(`Invalid subscription status: ${row.subscription_status}. Must be one of: ${validStatuses.join(', ')}`);
  }

  // Process platform
  const validPlatforms = ['instagram', 'youtube'];
  const platform = row.platform?.toLowerCase();
  if (platform && !validPlatforms.includes(platform)) {
    throw new Error(`Invalid platform: ${row.platform}. Must be one of: ${validPlatforms.join(', ')}`);
  }

  // Process max accounts
  const maxAccounts = parseInt(row.max_accounts || '1');
  if (isNaN(maxAccounts) || maxAccounts < 1) {
    throw new Error(`Invalid max_accounts: ${row.max_accounts}. Must be a positive number`);
  }

  // Process subscription end date
  let subscriptionEndDate: string | undefined;
  if (row.subscription_end_date) {
    const date = new Date(row.subscription_end_date);
    if (isNaN(date.getTime())) {
      throw new Error(`Invalid subscription_end_date format: ${row.subscription_end_date}. Use YYYY-MM-DD format`);
    }
    subscriptionEndDate = date.toISOString();
  }

  return {
    full_name: row.full_name,
    email: row.email,
    username: row.username,
    platform,
    subscription_status: subscriptionStatus,
    subscription_end_date: subscriptionEndDate,
    max_accounts: maxAccounts
  };
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verify admin access
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid authentication' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();

    if (profileError || !profile?.is_admin) {
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { csvData } = await req.json();
    
    if (!csvData) {
      return new Response(
        JSON.stringify({ error: 'CSV data is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Starting bulk import process...');

    // Parse and validate CSV data
    const rawUsers = parseCSV(csvData);
    console.log(`Parsed ${rawUsers.length} users from CSV`);

    const processedUsers: ProcessedUser[] = [];
    const validationErrors: string[] = [];

    // Validate each user
    for (let i = 0; i < rawUsers.length; i++) {
      try {
        const processedUser = validateAndProcessUser(rawUsers[i]);
        processedUsers.push(processedUser);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        validationErrors.push(`Row ${i + 2}: ${errorMessage}`);
      }
    }

    if (validationErrors.length > 0) {
      return new Response(
        JSON.stringify({ 
          error: 'Validation errors found', 
          details: validationErrors 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const results = {
      successful: 0,
      failed: 0,
      errors: [] as string[]
    };

    // Process each user
    for (const userData of processedUsers) {
      try {
        console.log(`Processing user: ${userData.email}`);

        // Check if user already exists
        const { data: existingUser } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', userData.email)
          .single();

        let userId: string;

        if (existingUser) {
          // Update existing user
          userId = existingUser.id;
          const { error: updateError } = await supabase
            .from('profiles')
            .update({
              full_name: userData.full_name,
              subscription_status: userData.subscription_status,
              subscription_end_date: userData.subscription_end_date,
              max_accounts: userData.max_accounts
            })
            .eq('id', userId);

          if (updateError) {
            throw new Error(`Failed to update user: ${updateError.message}`);
          }
        } else {
          // Create new user profile
          const { data: newUser, error: createError } = await supabase
            .from('profiles')
            .insert({
              id: crypto.randomUUID(),
              email: userData.email,
              full_name: userData.full_name,
              subscription_status: userData.subscription_status,
              subscription_end_date: userData.subscription_end_date,
              max_accounts: userData.max_accounts
            })
            .select('id')
            .single();

          if (createError || !newUser) {
            throw new Error(`Failed to create user: ${createError?.message}`);
          }

          userId = newUser.id;
        }

        // Create subscription record if needed
        if (userData.subscription_status === 'active' && userData.subscription_end_date) {
          const { error: subError } = await supabase
            .from('user_subscriptions')
            .upsert({
              user_id: userId,
              status: userData.subscription_status,
              subscription_start: new Date().toISOString(),
              subscription_end: userData.subscription_end_date,
              accounts_count: userData.max_accounts
            });

          if (subError) {
            console.error(`Failed to create subscription for ${userData.email}:`, subError);
          }
        }

        // Create social account if username and platform provided
        if (userData.username && userData.platform) {
          const { error: accountError } = await supabase
            .from('social_accounts')
            .insert({
              client_id: userId,
              client_email: userData.email,
              username: userData.username,
              platform: userData.platform,
              status: 'active'
            });

          if (accountError) {
            console.error(`Failed to create social account for ${userData.email}:`, accountError);
          }
        }

        results.successful++;
        console.log(`Successfully processed user: ${userData.email}`);

      } catch (error) {
        results.failed++;
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        results.errors.push(`${userData.email}: ${errorMessage}`);
        console.error(`Failed to process user ${userData.email}:`, error);
      }
    }

    console.log(`Bulk import completed. Success: ${results.successful}, Failed: ${results.failed}`);

    return new Response(
      JSON.stringify({
        message: 'Bulk import completed',
        results: {
          total: processedUsers.length,
          successful: results.successful,
          failed: results.failed,
          errors: results.errors
        }
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Bulk import error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error', 
        details: errorMessage 
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});