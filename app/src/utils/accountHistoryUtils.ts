import { supabase } from "@/integrations/supabase/client";

export interface AccountAction {
  username: string;
  platform: string;
  action: 'add' | 'delete';
}

export async function logAccountAction({ username, platform, action }: AccountAction) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('account_history')
      .insert({
        user_id: user.id,
        account_username: username,
        platform,
        action,
        ip_address: null, // Could be populated if needed
        user_agent: navigator.userAgent
      });

    if (error) {
      console.error('Failed to log account action:', error);
    }
  } catch (error) {
    console.error('Error logging account action:', error);
  }
}

export async function checkForAbuse(): Promise<boolean> {
  // PAUSED: Suspicious activity flagging mechanism disabled
  return false;
  
  /* ORIGINAL CODE - PAUSED
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    const { data, error } = await supabase
      .rpc('detect_account_abuse', { check_user_id: user.id });

    if (error) {
      console.error('Failed to check for abuse:', error);
      return false;
    }

    return data || false;
  } catch (error) {
    console.error('Error checking for abuse:', error);  
    return false;
  }
  */
}

export async function flagUserForAbuse(reason: string = 'Excessive add/delete activity (>10 per day)') {
  // PAUSED: Suspicious activity flagging mechanism disabled
  console.log('Abuse flagging paused - would have flagged for:', reason);
  return;
  
  /* ORIGINAL CODE - PAUSED
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('profiles')
      .update({
        abuse_flagged: true,
        abuse_flagged_at: new Date().toISOString(),
        abuse_reason: reason
      })
      .eq('id', user.id);

    if (error) {
      console.error('Failed to flag user for abuse:', error);
    } else {
      console.warn('User flagged for abuse:', user.id, reason);
    }
  } catch (error) {
    console.error('Error flagging user for abuse:', error);
  }
  */
}