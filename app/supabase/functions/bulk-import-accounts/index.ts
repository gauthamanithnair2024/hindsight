import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Types for CSV data
interface AccountRow {
  username: string;
  platform: string;
}

interface ProcessedAccount {
  username: string;
  platform: string;
}

function parseCSV(csvText: string): AccountRow[] {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) {
    throw new Error('CSV must have at least a header row and one data row');
  }

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));
  const rows: AccountRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
    const row: any = {};
    
    headers.forEach((header, index) => {
      if (values[index]) {
        row[header] = values[index];
      }
    });
    
    if (row.username && row.platform) {
      rows.push(row);
    }
  }

  return rows;
}

function validateAndProcessAccount(row: AccountRow): ProcessedAccount {
  // Validate required fields
  if (!row.username || !row.platform) {
    throw new Error(`Missing required fields (username, platform) in row: ${JSON.stringify(row)}`);
  }

  // Process platform
  const validPlatforms = ['instagram', 'youtube'];
  const platform = row.platform.toLowerCase();
  if (!validPlatforms.includes(platform)) {
    throw new Error(`Invalid platform: ${row.platform}. Must be one of: ${validPlatforms.join(', ')}`);
  }

  return {
    username: row.username.trim(),
    platform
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

    const { csvData, userId } = await req.json();
    
    if (!csvData || !userId) {
      return new Response(
        JSON.stringify({ error: 'CSV data and user ID are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Starting bulk account import for user: ${userId}`);

    // Verify the target user exists
    const { data: targetUser, error: userError } = await supabase
      .from('profiles')
      .select('id, email, full_name')
      .eq('id', userId)
      .single();

    if (userError || !targetUser) {
      return new Response(
        JSON.stringify({ error: 'Target user not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse and validate CSV data
    const rawAccounts = parseCSV(csvData);
    console.log(`Parsed ${rawAccounts.length} accounts from CSV`);

    const processedAccounts: ProcessedAccount[] = [];
    const validationErrors: string[] = [];

    // Validate each account
    for (let i = 0; i < rawAccounts.length; i++) {
      try {
        const processedAccount = validateAndProcessAccount(rawAccounts[i]);
        processedAccounts.push(processedAccount);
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

    // Process each account
    for (const accountData of processedAccounts) {
      try {
        console.log(`Processing account: ${accountData.username} (${accountData.platform})`);

        // Check if account already exists for this user
        const { data: existingAccount } = await supabase
          .from('social_accounts')
          .select('id')
          .eq('client_id', userId)
          .eq('username', accountData.username)
          .eq('platform', accountData.platform)
          .single();

        if (existingAccount) {
          results.errors.push(`${accountData.username} (${accountData.platform}): Account already exists for this user`);
          results.failed++;
          continue;
        }

        // Create social account with 'processing' status
        const { data: account, error: accountError } = await supabase
          .from('social_accounts')
          .insert({
            client_id: userId,
            client_email: targetUser.email,
            username: accountData.username,
            platform: accountData.platform,
            status: 'processing'
          })
          .select()
          .single();

        if (accountError) {
          throw new Error(`Failed to create social account: ${accountError.message}`);
        }

        // Add to processing queue instead of immediate analysis
        const { error: queueError } = await supabase
          .from('account_processing_queue')
          .insert({
            account_id: account.id,
            username: accountData.username,
            platform: accountData.platform,
            user_id: userId,
            status: 'pending'
          });

        if (queueError) {
          console.error(`Failed to queue account ${accountData.username}:`, queueError);
          // Update account status to failed if we can't queue it
          await supabase
            .from('social_accounts')
            .update({ status: 'failed' })
            .eq('id', account.id);
          throw new Error(`Failed to queue account for processing: ${queueError.message}`);
        }

        console.log(`Successfully queued account for processing: ${accountData.username} (${accountData.platform})`)

        results.successful++;
        console.log(`Successfully created account: ${accountData.username} (${accountData.platform})`);

      } catch (error) {
        results.failed++;
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        results.errors.push(`${accountData.username} (${accountData.platform}): ${errorMessage}`);
        console.error(`Failed to process account ${accountData.username}:`, error);
      }
    }

    console.log(`Bulk account import completed. Success: ${results.successful}, Failed: ${results.failed}`);

    return new Response(
      JSON.stringify({
        message: 'Bulk account import completed',
        results: {
          total: processedAccounts.length,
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
    console.error('Bulk account import error:', error);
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