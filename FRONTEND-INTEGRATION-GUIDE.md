# ACKAI Frontend Integration Guide

## Overview

This guide explains how to integrate a frontend application with the ACKAI backend, which provides AI-powered human rights assistance in the Philippines using Agora Conversational AI and Google Gemini.

## Architecture

The backend consists of:
- **Express.js API server** with authentication and conversation management
- **AWS DynamoDB** for user accounts and conversation persistence
- **Agora Conversational AI** for real-time voice/text conversations
- **Google Gemini 2.0 Flash** as the AI model for human rights responses

## Authentication Flow

### 1. User Registration
```javascript
const registerUser = async (email, password) => {
  const response = await fetch('/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  if (response.ok) {
    const data = await response.json();
    console.log('Registration successful');
  }
};
```

### 2. User Login
```javascript
const loginUser = async (email, password) => {
  const response = await fetch('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  if (response.ok) {
    const data = await response.json();
    // Store JWT token securely (localStorage, secure cookie, etc.)
    localStorage.setItem('authToken', data.token);
    localStorage.setItem('userId', data.userId);
  }
};
```

### 3. Making Authenticated Requests
```javascript
const makeAuthenticatedRequest = async (url, options = {}) => {
  const token = localStorage.getItem('authToken');
  if (!token) {
    throw new Error('No authentication token found');
  }

  return fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
};
```

## Conversation Management

### 1. Get All Conversations
```javascript
const getConversations = async () => {
  const response = await makeAuthenticatedRequest('/api/conversations');
  if (response.ok) {
    const data = await response.json();
    // data.conversations contains array of conversation objects
    return data.conversations;
  }
};
```

**Response Format:**
```javascript
{
  "conversations": [
    {
      "conversationId": "conv_1764215028123_abc123def",
      "name": "Police Harassment Case",
      "messageCount": 5,
      "lastUpdated": "2025-11-27T10:30:00.000Z",
      "lastMessage": "What should I do if the police..."
    }
  ]
}
```

### 2. Get Conversation History
```javascript
const getConversationHistory = async (conversationId) => {
  const response = await makeAuthenticatedRequest(`/api/conversations/${conversationId}`);
  if (response.ok) {
    const data = await response.json();
    return data.messages; // Array of message objects
  }
};
```

**Message Format:**
```javascript
[
  {
    "role": "user",
    "content": "Hinuli ako ng pulis walang warrant",
    "timestamp": "2025-11-27T10:30:00.000Z"
  },
  {
    "role": "model",
    "content": "*Right Against Warrantless Arrest*\n\"Hindi ka pwedeng arestuhin...\"",
    "timestamp": "2025-11-27T10:30:05.000Z"
  }
]
```

### 3. Rename Conversation
```javascript
const renameConversation = async (conversationId, newName) => {
  const response = await makeAuthenticatedRequest(`/api/conversations/${conversationId}/name`, {
    method: 'PUT',
    body: JSON.stringify({ name: newName })
  });

  if (response.ok) {
    console.log('Conversation renamed successfully');
  }
};
```

## Agora Real-Time Conversation Integration

### 1. Get Configuration
```javascript
const getConfig = async () => {
  const response = await fetch('/config');
  if (response.ok) {
    const config = await response.json();
    return config; // Contains Agora App ID and other config
  }
};
```

### 2. Start AI Conversation
```javascript
const startConversation = async (channel, uid, token, conversationId = null) => {
  const response = await makeAuthenticatedRequest('/api/convo-ai/start', {
    method: 'POST',
    body: JSON.stringify({
      channel,
      uid,
      token,
      conversationId // Optional: will be generated if not provided
    })
  });

  if (response.ok) {
    const data = await response.json();
    // data now includes conversationId for tracking
    console.log('Agent started:', data.agent_id);
    console.log('Conversation ID:', data.conversationId);
    return data;
  }
};
```

**Important:** The response now includes both `agent_id` (from Agora) and `conversationId` (for backend tracking).

### 3. Save Conversation Messages
```javascript
const saveMessage = async (conversationId, message, role, name = null) => {
  const response = await makeAuthenticatedRequest('/api/save-message', {
    method: 'POST',
    body: JSON.stringify({
      conversationId,
      message,
      role, // 'user' or 'model'
      name // Optional: to rename conversation
    })
  });

  if (response.ok) {
    console.log('Message saved successfully');
  }
};
```

### 4. End Conversation
```javascript
const endConversation = async (agentId) => {
  const response = await makeAuthenticatedRequest(`/api/convo-ai/agents/${agentId}/leave`, {
    method: 'POST'
  });

  if (response.ok) {
    console.log('Conversation ended');
  }
};
```

## Complete Integration Example

```javascript
class ACKAIClient {
  constructor() {
    this.authToken = localStorage.getItem('authToken');
    this.userId = localStorage.getItem('userId');
  }

  // Authentication
  async login(email, password) {
    const response = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    if (response.ok) {
      const data = await response.json();
      this.authToken = data.token;
      this.userId = data.userId;
      localStorage.setItem('authToken', this.authToken);
      localStorage.setItem('userId', this.userId);
      return true;
    }
    return false;
  }

  // Conversation Management
  async getConversations() {
    const response = await this.authenticatedRequest('/api/conversations');
    return response.ok ? (await response.json()).conversations : [];
  }

  async startConversation(channel, uid, token, conversationId = null) {
    const response = await this.authenticatedRequest('/api/convo-ai/start', {
      method: 'POST',
      body: JSON.stringify({ channel, uid, token, conversationId })
    });

    if (response.ok) {
      const data = await response.json();
      this.currentConversationId = data.conversationId;
      return data;
    }
    return null;
  }

  async saveMessage(message, role) {
    if (!this.currentConversationId) return;

    await this.authenticatedRequest('/api/save-message', {
      method: 'POST',
      body: JSON.stringify({
        conversationId: this.currentConversationId,
        message,
        role
      })
    });
  }

  // Helper method for authenticated requests
  async authenticatedRequest(url, options = {}) {
    if (!this.authToken) {
      throw new Error('Not authenticated');
    }

    return fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        'Authorization': `Bearer ${this.authToken}`,
        'Content-Type': 'application/json'
      }
    });
  }
}

// Usage Example
const client = new ACKAIClient();

// Login
await client.login('user@example.com', 'password');

// Get existing conversations
const conversations = await client.getConversations();

// Start new conversation
const agoraConfig = await client.getConfig();
const conversationData = await client.startConversation(
  'test-channel',
  'user-123',
  agoraConfig.AGORA_TOKEN
);

// Save messages as they come in
await client.saveMessage('Hello ACKAI', 'user');
await client.saveMessage('*Right Against Warrantless Arrest*...', 'model');
```

## Agora SDK Integration

For real-time voice/text conversations, integrate with Agora RTC SDK:

```javascript
import AgoraRTC from 'agora-rtc-sdk-ng';

// Initialize Agora client
const agoraClient = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });

// Join channel
await agoraClient.join(appId, channel, token, uid);

// Publish local audio/video tracks
const localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack();
await agoraClient.publish([localAudioTrack]);

// Handle remote tracks (AI agent)
agoraClient.on('user-published', async (user, mediaType) => {
  await agoraClient.subscribe(user, mediaType);
  if (mediaType === 'audio') {
    user.audioTrack.play();
  }
});
```

## Error Handling

```javascript
const handleAPIError = (error, response) => {
  if (response.status === 401) {
    // Token expired, redirect to login
    localStorage.removeItem('authToken');
    window.location.href = '/login';
  } else if (response.status === 403) {
    // Invalid token
    console.error('Invalid authentication');
  } else if (response.status >= 500) {
    // Server error
    console.error('Server error:', error);
  }
};
```

## Environment Setup

Create a `.env` file in your frontend project:

```env
VITE_BACKEND_URL=http://localhost:3000
VITE_AGORA_APP_ID=your_agora_app_id
```

## Security Considerations

1. **Token Storage**: Use secure HTTP-only cookies for JWT tokens in production
2. **HTTPS**: Always use HTTPS in production
3. **Input Validation**: Validate all user inputs before sending to backend
4. **Rate Limiting**: Implement rate limiting for API calls
5. **CORS**: Configure CORS properly on the backend

## Testing

Use the provided `API-TESTING-GUIDE.md` for testing individual endpoints. For integration testing:

1. Start the backend server
2. Test authentication flow
3. Test conversation creation and message saving
4. Test Agora integration with actual voice/text

## Troubleshooting

**Common Issues:**

1. **CORS Errors**: Ensure backend allows your frontend origin
2. **Token Expiration**: Handle 401 responses by refreshing tokens
3. **Conversation Not Found**: Ensure conversationId is valid and user has access
4. **Agora Connection Issues**: Check Agora App ID and tokens

**Debug Tips:**
- Check browser Network tab for API calls
- Verify JWT token format and expiration
- Test with the API testing guide first
- Check server logs for backend errors