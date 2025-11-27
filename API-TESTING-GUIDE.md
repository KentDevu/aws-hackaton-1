# ACKAI-BE API Testing Guide

This document provides comprehensive testing instructions for all ACKAI-BE API endpoints using Postman or curl commands.

## Prerequisites

1. **Server Running**: Ensure the backend is running on `http://localhost:3000`
2. **DynamoDB Tables**: Users and Conversations tables must be created
3. **Environment**: All `.env` variables configured

## Authentication Flow

Most endpoints require JWT authentication. Here's the flow:

1. Register a user → Get user details
2. Login → Get JWT token
3. Include token in `Authorization: Bearer <token>` header for protected routes

## Test Endpoints

### 1. User Registration

**Method**: POST  
**URL**: `http://localhost:3000/register`  
**Headers**:
```
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "email": "test@example.com",
  "password": "testpass123"
}
```

**Expected Response** (201):
```json
{
  "message": "User registered successfully"
}
```

**Curl Command**:
```bash
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"testpass123"}'
```

### 2. User Login

**Method**: POST  
**URL**: `http://localhost:3000/login`  
**Headers**:
```
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "email": "test@example.com",
  "password": "testpass123"
}
```

**Expected Response** (200):
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "userId": "user_id_here"
}
```

**Curl Command**:
```bash
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"testpass123"}'
```

**Save the token** for subsequent requests.

### 3. Get Configuration

**Method**: GET  
**URL**: `http://localhost:3000/config`  

**Expected Response** (200):
```json
{
  "AGORA_APPID": "your_app_id",
  "AGORA_TOKEN": null,
  "GEMINI_KEY": "your_gemini_key",
  "TTS_MINIMAX_KEY": "your_tts_key",
  "TTS_MINIMAX_GROUPID": "your_group_id",
  "AVATAR_AKOOL_KEY": "your_avatar_key"
}
```

**Curl Command**:
```bash
curl -X GET http://localhost:3000/config
```

### 4. Start Conversation (Authenticated)

**Method**: POST  
**URL**: `http://localhost:3000/api/convo-ai/start`  
**Headers**:
```
Authorization: Bearer <your_jwt_token>
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "conversationId": "conv_001",
  "channel": "test_channel_123",
  "uid": "user_123"
}
```

**Note**: The `token` field is optional for development. If not provided, an empty token will be used.

**Expected Response** (200): Agora join response with agent details

**Curl Command**:
```bash
curl -X POST http://localhost:3000/api/convo-ai/start \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"conversationId":"conv_001","channel":"test_channel_123","uid":"user_123"}'
```

### 5. Start Conversation (Anonymous)

**Method**: POST  
**URL**: `http://localhost:3000/api/convo-ai/start`  
**Headers**:
```
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "channel": "anonymous_channel_123",
  "uid": "anon_123"
}
```

**Note**: The `token` field is optional for development. If not provided, an empty token will be used.

**Expected Response** (200): Agora join response (no history loaded)

**Curl Command**:
```bash
curl -X POST http://localhost:3000/api/convo-ai/start \
  -H "Content-Type: application/json" \
  -d '{"channel":"anonymous_channel_123","uid":"anon_123"}'
```

### 6. Save Message (Authenticated Only)

**Method**: POST  
**URL**: `http://localhost:3000/api/save-message`  
**Headers**:
```
Authorization: Bearer <your_jwt_token>
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "conversationId": "conv_001",
  "message": "Hello, I need help with human rights in the Philippines",
  "role": "user",
  "name": "Detention Rights Inquiry"  // Optional: Set/update conversation name
}
```

**Expected Response** (200):
```json
{
  "message": "Message saved successfully"
}
```

**Curl Command**:
```bash
curl -X POST http://localhost:3000/api/save-message \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"conversationId":"conv_001","message":"Hello, I need help with human rights in the Philippines","role":"user","name":"Detention Rights Inquiry"}'
```

### 7. Update Conversation Name (Authenticated Only)

**Method**: PUT  
**URL**: `http://localhost:3000/api/conversations/{conversationId}/name`  
**Headers**:
```
Authorization: Bearer <your_jwt_token>
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "name": "Updated Conversation Name"
}
```

**Expected Response** (200):
```json
{
  "message": "Conversation name updated successfully"
}
```

**Curl Command**:
```bash
curl -X PUT http://localhost:3000/api/conversations/conv_001/name \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Updated Conversation Name"}'
```

### 8. Leave Conversation

**Method**: POST  
**URL**: `http://localhost:3000/api/convo-ai/agents/{agentId}/leave`  

**Expected Response** (200): Agora leave confirmation

**Curl Command**:
```bash
curl -X POST http://localhost:3000/api/convo-ai/agents/YOUR_AGENT_ID/leave
```

### 9. Get All Conversations (Authenticated Only)

**Method**: GET  
**URL**: `http://localhost:3000/api/conversations`  
**Headers**:
```
Authorization: Bearer <your_jwt_token>
```

**Expected Response** (200):
```json
{
  "conversations": [
    {
      "conversationId": "conv_001",
      "name": "Detention Rights Inquiry",
      "messageCount": 5,
      "lastUpdated": "2025-11-27T10:30:00.000Z",
      "lastMessage": "I am being detained right now, what can I do?"
    },
    {
      "conversationId": "conv_002", 
      "name": "Labor Rights Discussion",
      "messageCount": 12,
      "lastUpdated": "2025-11-27T09:15:00.000Z",
      "lastMessage": "Thank you for the information..."
    }
  ]
}
```

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/conversations \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### 10. Get Conversation History (Authenticated Only)

**Method**: GET  
**URL**: `http://localhost:3000/api/conversations/{conversationId}`  
**Headers**:
```
Authorization: Bearer <your_jwt_token>
```

**Expected Response** (200):
```json
{
  "messages": [
    {
      "role": "user",
      "content": "I am being detained right now, what can I do?",
      "timestamp": "2025-11-27T10:00:00.000Z"
    },
    {
      "role": "model",
      "content": "If you're being detained, you should...",
      "timestamp": "2025-11-27T10:00:05.000Z"
    }
  ]
}
```

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/conversations/conv_001 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Complete Test Flow

### Authenticated User Flow

1. **Register**: `POST /register`
2. **Login**: `POST /login` (save token)
3. **Start Conversation**: `POST /api/convo-ai/start` (with auth header)
4. **Send Messages**: Use Agora SDK in frontend (voice/text) - messages are automatically handled by the agent
5. **Save Messages**: `POST /api/save-message` after each message (optional, for persistence, can include name)
6. **Update Conversation Name**: `PUT /api/conversations/{id}/name` to rename conversations
7. **Get All Conversations**: `GET /api/conversations` to list all your conversations
8. **Get History**: `GET /api/conversations/{conversationId}` to retrieve conversation history
9. **Leave**: `POST /api/convo-ai/agents/{id}/leave`

### Anonymous User Flow

1. **Start Conversation**: `POST /api/convo-ai/start` (no auth)
2. **Send Messages**: Use Agora SDK (no persistence)
3. **Leave**: `POST /api/convo-ai/agents/{id}/leave`

## Postman Collection

You can import this collection into Postman:

```json
{
  "info": {
    "name": "ACKAI-BE API Tests",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Register User",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\"email\":\"test@example.com\",\"password\":\"testpass123\"}"
        },
        "url": {
          "raw": "http://localhost:3000/register",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["register"]
        }
      }
    },
    {
      "name": "Login User",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\"email\":\"test@example.com\",\"password\":\"testpass123\"}"
        },
        "url": {
          "raw": "http://localhost:3000/login",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["login"]
        }
      }
    },
    {
      "name": "Get Config",
      "request": {
        "method": "GET",
        "header": [],
        "url": {
          "raw": "http://localhost:3000/config",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["config"]
        }
      }
    },
    {
      "name": "Start Authenticated Conversation",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{jwt_token}}"
          },
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\"conversationId\":\"conv_001\",\"channel\":\"test_channel\",\"uid\":\"12345\"}"
        },
        "url": {
          "raw": "http://localhost:3000/api/convo-ai/start",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "convo-ai", "start"]
        }
      }
    },
    {
      "name": "Start Anonymous Conversation",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\"channel\":\"anon_channel\",\"uid\":\"67890\"}"
        },
        "url": {
          "raw": "http://localhost:3000/api/convo-ai/start",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "convo-ai", "start"]
        }
      }
    },
    {
      "name": "Save Message",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{jwt_token}}"
          },
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\"conversationId\":\"conv_001\",\"message\":\"Test message\",\"role\":\"user\"}"
        },
        "url": {
          "raw": "http://localhost:3000/api/save-message",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "save-message"]
        }
      }
    },
    {
      "name": "Update Conversation Name",
      "request": {
        "method": "PUT",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{jwt_token}}"
          },
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\"name\":\"Updated Conversation Name\"}"
        },
        "url": {
          "raw": "http://localhost:3000/api/conversations/conv_001/name",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "conversations", "conv_001", "name"]
        }
      }
    },
    {
      "name": "Get All Conversations",
      "request": {
        "method": "GET",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{jwt_token}}"
          }
        ],
        "url": {
          "raw": "http://localhost:3000/api/conversations",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "conversations"]
        }
      }
    },
    {
      "name": "Get Conversation History",
      "request": {
        "method": "GET",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{jwt_token}}"
          }
        ],
        "url": {
          "raw": "http://localhost:3000/api/conversations/conv_001",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "conversations", "conv_001"]
        }
      }
    }
  ],
  "variable": [
    {
      "key": "jwt_token",
      "value": "",
      "type": "string"
    }
  ]
}
```

## Testing Tips

1. **Set Environment Variables**: In Postman, set `jwt_token` variable after login
2. **Check Responses**: All successful responses return JSON
3. **Error Codes**:
   - 400: Bad request (missing fields)
   - 401: Unauthorized (missing/invalid token)
   - 500: Server error (check logs)
4. **Conversation IDs**: Use unique IDs for different conversations
5. **Agent IDs**: Get from start conversation response for leave endpoint
6. **Agora Token**: Optional for development; if not provided, an empty token is used

## Frontend Integration Guide

### How Frontend Gets Message Content for `/api/save-message`

#### For Text Input:
```javascript
// User types message
const userMessage = "I am being detained right now, what can I do?";

// Send to Agora agent via RTC
await client.sendStreamMessage(userMessage);

// Save to backend
await fetch('/api/save-message', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${jwtToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    conversationId: 'conv_001',
    message: userMessage,  // ← This comes from user input
    role: 'user'
  })
});
```

#### For Voice Input:
```javascript
// Agora ASR converts speech to text automatically
client.on('stream-message', (event) => {
  if (event.type === 'asr_result') {
    const transcribedText = event.data.text;  // ← Agora gives you the text
    
    // Save the transcribed text
    saveMessage(transcribedText, 'user');
  }
});
```

### Agent Responses (Voice + Text)

**Agent responds with BOTH voice AND text** (since `enable_text: true`):

```javascript
client.on('stream-message', (event) => {
  if (event.type === 'llm_response') {
    const agentText = event.data.text;  // ← Agent's text response
    
    // Save agent response
    saveMessage(agentText, 'model');
  }
  
  if (event.type === 'tts_audio') {
    // Voice audio data - play it
    playAudio(event.data.audio);
  }
});
```

### Gemini Context Flow

**❌ Gemini prompt is NOT called every message**

**✅ Gemini context is established ONCE when agent starts**

```
1. Agent Creation → Send system prompt + history to Gemini
2. User speaks → Agora STT → Text sent to Gemini
3. Gemini responds → Agora TTS → Voice response
4. Conversation continues with maintained context
```

**The system prompt you see is sent once during agent creation and persists throughout the conversation.**

### Complete Frontend Flow:

```javascript
// 1. Start conversation (get agent running)
const startResponse = await fetch('/api/convo-ai/start', { /* ... */ });
const { agent_id } = await startResponse.json();

// 2. Join the channel
const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
await client.join(APP_ID, CHANNEL, TOKEN, UID);

// 3. Handle user input (text or voice)
function sendUserMessage(text) {
  // Send to agent
  client.sendStreamMessage(text);
  
  // Save to backend
  saveMessage(text, 'user');
}

// 4. Handle agent responses
client.on('stream-message', (event) => {
  switch(event.type) {
    case 'asr_result':  // User speech → text
      saveMessage(event.data.text, 'user');
      break;
      
    case 'llm_response':  // Agent text response
      saveMessage(event.data.text, 'model');
      break;
      
    case 'tts_audio':  // Agent voice response
      playAudio(event.data.audio);
      break;
  }
});
```</content>
<parameter name="filePath">c:\development\ackai-be\API-TESTING-GUIDE.md