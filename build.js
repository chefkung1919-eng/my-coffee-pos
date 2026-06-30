const fs = require('fs');
const path = require('path');

try {
    const appJsPath = path.join(__dirname, 'app.js');
    console.log('Reading app.js from:', appJsPath);
    
    let content = fs.readFileSync(appJsPath, 'utf8');
    
    const supabaseUrl = process.env.SUPABASE_URL || '';
    const supabaseKey = process.env.SUPABASE_ANON_KEY || '';
    
    console.log('Environment variables read:');
    console.log('SUPABASE_URL exists:', !!supabaseUrl);
    console.log('SUPABASE_ANON_KEY exists:', !!supabaseKey);
    
    // Replace the placeholders with actual environment variables
    content = content.replace('__SUPABASE_URL_PLACEHOLDER__', supabaseUrl);
    content = content.replace('__SUPABASE_KEY_PLACEHOLDER__', supabaseKey);
    
    fs.writeFileSync(appJsPath, content, 'utf8');
    console.log('Successfully injected credentials into app.js during Vercel build!');
} catch (error) {
    console.error('Error during Vercel build processing:', error);
    process.exit(1);
}
