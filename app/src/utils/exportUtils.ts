import jsPDF from 'jspdf';
import { formatNumber } from './accountUtils';

export interface PostData {
  id: string;
  platform: string;
  account_username: string;
  likes: number;
  comments: number;
  views: number;
  engagement: number;
  created_at: Date;
  title?: string;
  caption?: string;
  url?: string;
}

export const exportToCSV = (posts: PostData[], filename: string = 'top-posts') => {
  const headers = [
    'Platform',
    'Account',
    'Title/Caption',
    'Views',
    'Likes', 
    'Comments',
    'Engagement',
    'Date',
    'URL'
  ];

  const csvContent = [
    headers.join(','),
    ...posts.map(post => [
      post.platform,
      post.account_username,
      `"${(post.title || post.caption || '').replace(/"/g, '""').substring(0, 100)}"`,
      post.views || 0,
      post.likes || 0,
      post.comments || 0,
      post.engagement || 0,
      new Date(post.created_at).toLocaleDateString(),
      post.url || ''
    ].join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const exportToPDF = (posts: PostData[], stats: any, filename: string = 'top-posts-report') => {
  const pdf = new jsPDF();
  const pageWidth = pdf.internal.pageSize.width;
  
  // Header
  pdf.setFontSize(20);
  pdf.text('Top Posts Report', pageWidth / 2, 20, { align: 'center' });
  
  // Stats
  pdf.setFontSize(12);
  let yPos = 40;
  pdf.text(`Total Views: ${formatNumber(stats.totalViews)}`, 20, yPos);
  pdf.text(`Average Views: ${formatNumber(stats.avgViews)}`, 20, yPos + 10);
  pdf.text(`Average Likes: ${formatNumber(stats.avgLikes)}`, 20, yPos + 20);
  pdf.text(`Average Comments: ${formatNumber(stats.avgComments)}`, 20, yPos + 30);
  
  // Posts table
  yPos = 80;
  pdf.setFontSize(14);
  pdf.text('Top Performing Posts', 20, yPos);
  
  yPos += 15;
  pdf.setFontSize(10);
  
  // Table headers
  pdf.text('Platform', 20, yPos);
  pdf.text('Account', 60, yPos);
  pdf.text('Views', 100, yPos);
  pdf.text('Likes', 130, yPos);
  pdf.text('Comments', 160, yPos);
  
  yPos += 10;
  
  // Table rows
  posts.slice(0, 15).forEach((post, index) => {
    if (yPos > 250) {
      pdf.addPage();
      yPos = 20;
    }
    
    pdf.text(`${index + 1}. ${post.platform}`, 20, yPos);
    pdf.text(post.account_username.substring(0, 15), 60, yPos);
    pdf.text(formatNumber(post.views), 100, yPos);
    pdf.text(formatNumber(post.likes), 130, yPos);
    pdf.text(formatNumber(post.comments), 160, yPos);
    yPos += 8;
  });
  
  // Footer
  pdf.setFontSize(8);
  pdf.text(`Generated on ${new Date().toLocaleDateString()}`, 20, pdf.internal.pageSize.height - 10);
  
  pdf.save(`${filename}.pdf`);
};

export const exportToJSON = (posts: PostData[], filename: string = 'top-posts-data') => {
  const data = {
    exportDate: new Date().toISOString(),
    totalPosts: posts.length,
    posts: posts.map(post => ({
      ...post,
      created_at: post.created_at.toISOString()
    }))
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.json`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const exportToTXT = (posts: PostData[], filename: string = 'top-posts') => {
  const lines = [
    '═══════════════════════════════════════════════════════════════',
    '                        TOP POSTS REPORT',
    '═══════════════════════════════════════════════════════════════',
    `Generated: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`,
    `Total Posts: ${posts.length}`,
    '═══════════════════════════════════════════════════════════════',
    '',
  ];

  posts.forEach((post, index) => {
    lines.push(`───────────────────────────────────────────────────────────────`);
    lines.push(`POST #${index + 1}`);
    lines.push(`───────────────────────────────────────────────────────────────`);
    lines.push(`Platform: ${post.platform.toUpperCase()}`);
    lines.push(`Account: @${post.account_username}`);
    
    if (post.title) {
      lines.push(`Title: ${post.title}`);
    }
    if (post.caption) {
      lines.push(`Caption: ${post.caption.substring(0, 200)}${post.caption.length > 200 ? '...' : ''}`);
    }
    
    lines.push('');
    lines.push(`Stats:`);
    lines.push(`  • Views: ${(post.views || 0).toLocaleString()}`);
    lines.push(`  • Likes: ${(post.likes || 0).toLocaleString()}`);
    lines.push(`  • Comments: ${(post.comments || 0).toLocaleString()}`);
    lines.push(`  • Engagement: ${(post.engagement || 0).toFixed(2)}%`);
    lines.push('');
    lines.push(`Posted: ${new Date(post.created_at).toLocaleDateString()}`);
    
    if (post.url) {
      lines.push(`URL: ${post.url}`);
    }
    lines.push('');
  });

  lines.push('═══════════════════════════════════════════════════════════════');
  lines.push('                        END OF REPORT');
  lines.push('═══════════════════════════════════════════════════════════════');

  const content = lines.join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.txt`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};