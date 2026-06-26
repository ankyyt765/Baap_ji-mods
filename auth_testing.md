# Auth Testing Playbook (Emergent Google Auth)

## Quick Test Identity Creation (mongosh)
```
mongosh --eval "
use('test_database');
var userId = 'test-admin-' + Date.now();
var sessionToken = 'test_session_' + Date.now();
db.users.insertOne({
  user_id: userId,
  email: 'admin@globalfasteners.test',
  name: 'Test Admin',
  picture: 'https://via.placeholder.com/150',
  role: 'admin',
  created_at: new Date()
});
db.user_sessions.insertOne({
  user_id: userId,
  session_token: sessionToken,
  expires_at: new Date(Date.now() + 7*24*60*60*1000),
  created_at: new Date()
});
print('Session token: ' + sessionToken);
print('User ID: ' + userId);
"
```

## Backend curl
- GET /api/auth/me with Authorization: Bearer SESSION_TOKEN
- GET /api/products with the same auth
- POST /api/products to create inventory items
- POST /api/ai/chat with prompt

## Browser test
Set cookie session_token to the value created above, navigate to /dashboard.
