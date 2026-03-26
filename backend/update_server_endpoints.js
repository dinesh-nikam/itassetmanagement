const fs = require('fs');

// Read current server.js
let serverContent = fs.readFileSync('server.js', 'utf8');

// Check if profile endpoints already exist
if (!serverContent.includes('/api/users/profile')) {
  // Add profile endpoints before the final app.listen
  const profileEndpoints = `

// Update user profile
app.put('/api/users/profile', auth, async (req, res) => {
  const client = getClient();
  const { username, email } = req.body;
  
  try {
    await client.connect();
    
    // Check if username is taken by another user
    const existingUser = await client.query(
      'SELECT id FROM users WHERE username = $1 AND id != $2',
      [username, req.user.id]
    );
    
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ message: 'Username already taken' });
    }
    
    const result = await client.query(
      'UPDATE users SET username = $1, email = $2 WHERE id = $3 RETURNING id, username, email, role',
      [username, email, req.user.id]
    );
    
    // Log activity
    await client.query(
      \`INSERT INTO activity_logs (action, user_id, username, details)
       VALUES (\$1, \$2, \$3, \$4)\`,
      ['PROFILE_UPDATED', req.user.id, req.user.username, { username, email }]
    );
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: error.message });
  } finally {
    await client.end();
  }
});

// Change password
app.post('/api/users/change-password', auth, async (req, res) => {
  const client = getClient();
  const { currentPassword, newPassword } = req.body;
  
  try {
    await client.connect();
    
    // Get current user with password
    const userResult = await client.query(
      'SELECT * FROM users WHERE id = $1',
      [req.user.id]
    );
    
    const user = userResult.rows[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Verify current password
    const bcrypt = require('bcryptjs');
    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    
    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    // Update password
    await client.query(
      'UPDATE users SET password = $1 WHERE id = $2',
      [hashedPassword, req.user.id]
    );
    
    // Log activity
    await client.query(
      \`INSERT INTO activity_logs (action, user_id, username, details)
       VALUES (\$1, \$2, \$3, \$4)\`,
      ['PASSWORD_CHANGED', req.user.id, req.user.username, {}]
    );
    
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: error.message });
  } finally {
    await client.end();
  }
});

console.log('✅ Profile endpoints added');
`;

  // Find the position before app.listen
  const listenPos = serverContent.lastIndexOf('app.listen');
  if (listenPos !== -1) {
    serverContent = serverContent.slice(0, listenPos) + profileEndpoints + '\n' + serverContent.slice(listenPos);
    fs.writeFileSync('server.js', serverContent);
    console.log('✅ Profile endpoints added to server.js');
  } else {
    console.log('⚠️ Could not find app.listen, endpoints not added');
  }
} else {
  console.log('✅ Profile endpoints already exist');
}
