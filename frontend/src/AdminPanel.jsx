import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';

// 1. Initialize Supabase client safely
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = (supabaseUrl && supabaseKey) ? createClient(supabaseUrl, supabaseKey) : null;

const AdminPanel = () => {
  const [username, setUsername] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // 2. Function to Add User
  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!username.trim()) return;

    setIsLoading(true);
    setMessage('');

    let cleanHandle = username.trim();

    // Extract username if a full URL is pasted
    try {
      const parsedUrl = new URL(cleanHandle);
      const allowedHosts = ['leetcode.com', 'www.leetcode.com'];
      if (allowedHosts.includes(parsedUrl.hostname.toLowerCase())) {
        const parts = parsedUrl.pathname.split('/').filter(Boolean);
        if (parts.length > 0) {
          cleanHandle = parts[parts.length - 1];
        }
      }
    } catch {
      // Not a URL; treat input as a direct username
    }

    // Validate username
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanHandle)) {
      setMessage('❌ Error: Invalid LeetCode username format.');
      setIsLoading(false);
      return;
    }

    let addedViaSupabase = false;

    if (supabase) {
      try {
        const { data: apiData, error: apiError } = await supabase.functions.invoke('get-user-stats', {
          body: { username: cleanHandle }
        });

        if (!apiError && apiData && !apiData.error && apiData.matchedUser) {
          const matchedUser = apiData.matchedUser;
          const stats = matchedUser.submitStats?.acSubmissionNum || [];
          
          const totalSolved = stats.find(s => s.difficulty === 'All')?.count || 0;
          const easySolved = stats.find(s => s.difficulty === 'Easy')?.count || 0;
          const mediumSolved = stats.find(s => s.difficulty === 'Medium')?.count || 0;
          const hardSolved = stats.find(s => s.difficulty === 'Hard')?.count || 0;
          const name = matchedUser.profile?.realName || matchedUser.username || cleanHandle;

          const { error } = await supabase
            .from('leaderboard')
            .insert([
              { 
                leetcode_handle: cleanHandle,
                total_solved: totalSolved,
                previous_day_total_solved: totalSolved,
                easy_solved: easySolved,
                medium_solved: mediumSolved,
                hard_solved: hardSolved,
                name: name,
                url: `https://leetcode.com/${cleanHandle}/`
              }
            ]);

          if (error) {
            if (error.code === '23505') {
              setMessage('❌ Error: User already exists in leaderboard.');
            } else {
              setMessage(`❌ Error: ${error.message}`);
            }
          } else {
            const now = new Date();
            const timeString = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
            
            await supabase.from('activities').insert([{
              text: `🎉 ${name} got added to the leaderboards.`,
              time: timeString,
              created_at: now.toISOString()
            }]);

            setMessage('✅ Success: User added successfully!');
            setUsername(''); 
          }
          addedViaSupabase = true;
        }
      } catch (error) {
        console.warn('Supabase add user failed, falling back to server API:', error);
      }
    }

    if (!addedViaSupabase) {
      try {
        const response = await fetch('/api/add-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: cleanHandle })
        });
        const resData = await response.json();
        if (response.ok) {
          setMessage(`✅ Success: ${resData.message || 'User added successfully!'}`);
          setUsername('');
        } else {
          setMessage(`❌ Error: ${resData.error || 'Failed to add user'}`);
        }
      } catch (err) {
        setMessage(`❌ Error: ${err.message || 'Connection failed'}`);
      } finally {
        setIsLoading(false);
      }
    } else {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      width: '100vw', 
      backgroundColor: '#0d0d0d', 
      display: 'flex', 
      alignItems: 'center',    
      justifyContent: 'center', 
      padding: '20px',
      boxSizing: 'border-box'
    }}>
      <div style={{ 
        backgroundColor: '#1a1a1a', 
        padding: '40px', 
        borderRadius: '12px', 
        boxShadow: '0 8px 24px rgba(0,0,0,0.5)', 
        maxWidth: '400px', 
        width: '100%', 
        textAlign: 'center', 
        border: '1px solid #333' 
      }}>
        
        <h1 style={{ color: '#4ade80', margin: '0 0 20px 0' }}>🛡️ ADMIN PANEL</h1>
        <p style={{ color: '#888', marginBottom: '30px', fontSize: '0.9em' }}>
            Add new users to the leaderboard.<br/>
        </p>
        
        <form onSubmit={handleAddUser} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <input 
            type="text" 
            placeholder="LeetCode Username" 
            value={username} 
            onChange={(e) => setUsername(e.target.value)} 
            required
            style={{ 
              padding: '12px', 
              borderRadius: '5px', 
              border: '1px solid #333', 
              backgroundColor: '#2c2c2c', 
              color: 'white', 
              outline: 'none' 
            }}
          />
          <button 
            type="submit" 
            disabled={isLoading} 
            style={{ 
              padding: '12px', 
              background: isLoading ? '#22543d' : '#4ade80', 
              color: 'black', 
              border: 'none', 
              borderRadius: '5px', 
              fontWeight: 'bold', 
              cursor: isLoading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px'
            }}
          >
            {isLoading ? 'PROCESSING...' : 'ADD USER'}
          </button>
        </form>

        {message && (
          <div style={{ 
            marginTop: '20px', 
            padding: '10px', 
            borderRadius: '5px', 
            backgroundColor: message.includes('Success') ? 'rgba(74, 222, 128, 0.1)' : 'rgba(239, 68, 68, 0.1)', 
            color: message.includes('Success') ? '#4ade80' : '#ef4743',
            fontSize: '0.9em'
          }}>
            {message}
          </div>
        )}

        <div style={{ marginTop: '30px' }}>
          <Link to="/" style={{ color: '#888', textDecoration: 'none' }}>Back to Leaderboard</Link>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
