# ACKAI-BE (Agora Conversational AI Backend)

A Node.js backend service that integrates Agora Conversational AI with Google Gemini, specialized for human rights information in the Philippines. Supports voice/text input/output, multilingual conversations, and persistent chat history with user authentication.

## Features

- **Multilingual Support**: English, Tagalog, Taglish, and major Philippine dialects (Cebuano, Ilocano, Hiligaynon)
- **Voice & Text I/O**: Voice input (STT) and output (TTS) with text transcripts
- **Persistent Conversations**: Save/load chat history using DynamoDB
- **User Authentication**: JWT-based login/registration system
- **Human Rights Focus**: Specialized AI responses for Philippine legal and human rights information
- **One-to-Many Support**: Agora v2 enables multiple participants in conversations

## Prerequisites

- Node.js 18+
- AWS Account (for DynamoDB)
- Agora Account
- Google AI Studio Account (for Gemini API)
- Minimax Account (for TTS, optional)
- Akool Account (for Avatar, optional)

## Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Create `.env` file with required credentials:
   ```env
   PORT=3000
   AGORA_APPID=your_agora_app_id
   AGORA_REST_KEY=your_agora_rest_key
   AGORA_REST_SECRET=your_agora_rest_secret
   GEMINI_KEY=your_gemini_api_key
   TTS_MINIMAX_KEY=your_minimax_key
   TTS_MINIMAX_GROUPID=your_minimax_group_id
   AVATAR_AKOOL_KEY=your_akool_key
   AWS_ACCESS_KEY_ID=your_aws_access_key
   AWS_SECRET_ACCESS_KEY=your_aws_secret_key
   AWS_REGION=us-east-1
   JWT_SECRET=your_jwt_secret_key
   ```

4. Create DynamoDB tables:
   - **Users**: Primary Key `email` (String)
   - **Conversations**: Primary Key `conversationId` (String), Sort Key `userId` (String)

5. Start the server:
   ```bash
   npm start
   ```

## API Endpoints

### Authentication

#### Register User
```http
POST /register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securepassword"
}
```

**Response:**
```json
{
  "message": "User registered successfully"
}
```

#### Login User
```http
POST /login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securepassword"
}
```

**Response:**
```json
{
  "token": "jwt_token_here",
  "userId": "user_id_here"
}
```

### Configuration

#### Get Client Config
```http
GET /config
```

**Response:**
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

### Conversational AI

#### Start Conversation
```http
POST /api/convo-ai/start
Authorization: Bearer <jwt_token> (optional)
Content-Type: application/json

{
  "conversationId": "unique_conversation_id",
  "channel": "agora_channel_name",
  "uid": "user_id"
}
```

**Response:** Agora join response with agent details

#### Leave Conversation
```http
POST /api/convo-ai/agents/:agentId/leave
```

**Response:** Agora leave confirmation

#### Save Message (Authenticated Only)
```http
POST /api/save-message
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "conversationId": "unique_conversation_id",
  "message": "User's message content",
  "role": "user"
}
```

**Response:**
```json
{
  "message": "Message saved successfully"
}
```

## Postman Collection Examples

### 1. User Registration
```
Method: POST
URL: http://localhost:3000/register
Body (raw JSON):
{
  "email": "test@example.com",
  "password": "testpass123"
}
```

### 2. User Login
```
Method: POST
URL: http://localhost:3000/login
Body (raw JSON):
{
  "email": "test@example.com",
  "password": "testpass123"
}
```

Save the returned token for authenticated requests.

### 3. Start Conversation (Authenticated)
```
Method: POST
URL: http://localhost:3000/api/convo-ai/start
Headers:
  Authorization: Bearer <your_jwt_token>
Body (raw JSON):
{
  "conversationId": "conv_001",
  "channel": "test_channel",
  "uid": "12345"
}
```

### 4. Start Conversation (Anonymous)
```
Method: POST
URL: http://localhost:3000/api/convo-ai/start
Body (raw JSON):
{
  "channel": "test_channel",
  "uid": "12345"
}
```

### 5. Save Message
```
Method: POST
URL: http://localhost:3000/api/save-message
Headers:
  Authorization: Bearer <your_jwt_token>
Body (raw JSON):
{
  "conversationId": "conv_001",
  "message": "What are my rights when arrested?",
  "role": "user"
}
```

## How the App Works

### Architecture Flow

1. **Client Request**: Frontend sends start request with optional auth
2. **Authentication Check**: If JWT provided, load conversation history from DynamoDB
3. **Gemini Configuration**: Build LLM config with system prompt, history, and multilingual support
4. **Agora Integration**: Configure voice STT/TTS and join agent to Agora channel
5. **Real-time Conversation**: Agora handles voice/text conversion, Gemini provides AI responses
6. **Persistence**: Authenticated users' messages are saved to DynamoDB for future sessions

### Voice/Text Processing

- **Input**: Voice → Agora STT → Text → Gemini
- **Output**: Gemini Text → Agora TTS → Voice + Text Transcript
- **Languages**: Auto-detect and respond in user's language (English/Tagalog/Taglish/Dialects)

### Conversation Persistence

- **Authenticated**: History loaded on start, messages saved after each exchange
- **Anonymous**: No persistence, fresh conversation each time
- **Multiple Threads**: Different `conversationId` for separate conversation contexts

## Frontend Integration Guide

### Quick Setup

1. **Install Agora SDK**:
   ```bash
   npm install agora-rtc-react
   ```

2. **Basic Component Structure**:
   ```jsx
   import { useState, useEffect } from 'react';
   import AgoraRTC from 'agora-rtc-react';

   function ChatApp() {
     const [token, setToken] = useState(null);
     const [conversationId, setConversationId] = useState('default');
     const [channel, setChannel] = useState('human-rights-chat');
     const [agentJoined, setAgentJoined] = useState(false);

     // Login/Register functions
     const login = async (email, password) => {
       const response = await fetch('/login', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ email, password })
       });
       const data = await response.json();
       setToken(data.token);
       localStorage.setItem('token', data.token);
     };

     // Start conversation
     const startConversation = async () => {
       const headers = token ? { 
         'Authorization': `Bearer ${token}`,
         'Content-Type': 'application/json' 
       } : { 'Content-Type': 'application/json' };

       const response = await fetch('/api/convo-ai/start', {
         method: 'POST',
         headers,
         body: JSON.stringify({
           conversationId,
           channel,
           uid: Date.now().toString()
         })
       });

       if (response.ok) {
         setAgentJoined(true);
         // Initialize Agora client and join channel
       }
     };

     // Save message function
     const saveMessage = async (message, role) => {
       if (!token) return; // Skip for anonymous users

       await fetch('/api/save-message', {
         method: 'POST',
         headers: {
           'Authorization': `Bearer ${token}`,
           'Content-Type': 'application/json'
         },
         body: JSON.stringify({
           conversationId,
           message,
           role
         })
       });
     };

     return (
       <div>
         {!token && (
           <div>
             <input placeholder="Email" />
             <input placeholder="Password" type="password" />
             <button onClick={login}>Login</button>
           </div>
         )}

         <button onClick={startConversation} disabled={agentJoined}>
           {agentJoined ? 'Agent Active' : 'Start Conversation'}
         </button>

         {/* Agora RTC UI components */}
         {/* Voice controls, chat display, etc. */}
       </div>
     );
   }
   ```

### Key Integration Points

1. **Authentication**: Store JWT token and include in headers for protected routes
2. **Conversation Management**: Generate unique `conversationId` for different chat threads
3. **Agora Setup**: Use the `/config` endpoint to get Agora credentials
4. **Message Persistence**: Call `saveMessage()` after each user input and AI response
5. **Voice UI**: Implement Agora's voice controls for STT/TTS functionality

### Sample Conversation Flow

```javascript
// 1. User logs in
await login('user@example.com', 'password');

// 2. Start conversation
await startConversation();

// 3. User speaks/ types: "What are my rights when arrested?"
await saveMessage("What are my rights when arrested?", "user");

// 4. AI responds (via Agora)
// Display response and save it
await saveMessage(aiResponse, "assistant");
```

## Error Handling

- **401 Unauthorized**: Invalid/missing JWT token
- **400 Bad Request**: Missing required fields
- **500 Internal Server Error**: Server configuration issues

## Security Notes

- Never expose API secrets in client-side code
- Use HTTPS in production
- Validate JWT tokens on protected routes
- Store tokens securely (localStorage with expiration)

## Support

For issues with Agora integration, refer to [Agora Documentation](https://docs.agora.io).
For Gemini API issues, check [Google AI Studio](https://makersuite.google.com/app/apikey).</content>
<parameter name="filePath">c:\development\ackai-be\README.md