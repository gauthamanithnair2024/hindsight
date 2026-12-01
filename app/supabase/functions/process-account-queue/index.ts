import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Initialize Supabase client with service role key
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    console.log('🔄 Starting queue processor...');

    // Get pending and failed items from queue (limited batch size)
    const { data: queueItems, error: queueError } = await supabaseAdmin
      .from('account_processing_queue')
      .select('*')
      .in('status', ['pending', 'failed'])
      .lt('retry_count', 3) // Don't retry more than 3 times
      .order('created_at', { ascending: true })
      .limit(10); // Process max 10 items at a time

    if (queueError) {
      console.error('Failed to fetch queue items:', queueError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch queue items' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    if (!queueItems || queueItems.length === 0) {
      console.log('📭 No items in queue to process');
      return new Response(
        JSON.stringify({ message: 'No items to process', processed: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`📋 Processing ${queueItems.length} queue items...`);

    let processed = 0;
    let errors = 0;

    for (const item of queueItems) {
      try {
        console.log(`🔧 Processing ${item.username} (${item.platform})...`);

        // Update queue item to 'processing'
        await supabaseAdmin
          .from('account_processing_queue')
          .update({ 
            status: 'processing',
            updated_at: new Date().toISOString()
          })
          .eq('id', item.id);

        // Update social account to 'processing'
        await supabaseAdmin
          .from('social_accounts')
          .update({ status: 'processing' })
          .eq('id', item.account_id);

        // Call appropriate analysis function
        let analysisResult;
        if (item.platform === 'instagram') {
          analysisResult = await supabaseAdmin.functions.invoke('analyze-instagram-account', {
            body: { username: item.username }
          });
        } else if (item.platform === 'youtube') {
          analysisResult = await supabaseAdmin.functions.invoke('analyze-youtube-account', {
            body: { username: item.username }
          });
        } else {
          throw new Error(`Unsupported platform: ${item.platform}`);
        }

        if (analysisResult.error) {
          throw new Error(`Analysis failed: ${analysisResult.error.message}`);
        }

        console.log(`✅ Successfully triggered analysis for ${item.username}`);

        // Mark queue item as completed
        await supabaseAdmin
          .from('account_processing_queue')
          .update({ 
            status: 'completed',
            updated_at: new Date().toISOString()
          })
          .eq('id', item.id);

        // Update social account status to 'active' (analysis will update with data when complete)
        await supabaseAdmin
          .from('social_accounts')
          .update({ status: 'active' })
          .eq('id', item.account_id);

        processed++;
      } catch (error) {
        console.error(`❌ Failed to process ${item.username}:`, error);
        errors++;

        // Update retry count and status
        const newRetryCount = item.retry_count + 1;
        const newStatus = newRetryCount >= 3 ? 'failed' : 'failed'; // Will be picked up again if retry_count < 3

        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        await supabaseAdmin
          .from('account_processing_queue')
          .update({ 
            status: newStatus,
            retry_count: newRetryCount,
            error_message: errorMessage,
            updated_at: new Date().toISOString()
          })
          .eq('id', item.id);

        // Update social account status
        if (newRetryCount >= 3) {
          await supabaseAdmin
            .from('social_accounts')
            .update({ status: 'failed' })
            .eq('id', item.account_id);
        }
      }
    }

    console.log(`🎯 Queue processing complete. Processed: ${processed}, Errors: ${errors}`);

    return new Response(
      JSON.stringify({ 
        message: 'Queue processing complete',
        processed,
        errors,
        totalItems: queueItems.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Queue processor error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
})