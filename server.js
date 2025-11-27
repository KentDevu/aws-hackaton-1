const express = require("express");
const path = require("path");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const AWS = require("aws-sdk");
require('dotenv').config();

// Configure AWS
AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION || 'us-east-1'
});

const dynamodb = new AWS.DynamoDB.DocumentClient();

// change the port if necessary
const PORT = process.env.PORT ? Number(process.env.PORT) : 0; 

const dir = path.join(__dirname, "../frontend");
const app = express();
app.use(express.static(dir));

// parse JSON bodies from the browser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(dir));

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// Register endpoint
app.post("/register", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    // Check if user exists
    const existingUser = await dynamodb.get({
      TableName: 'Users',
      Key: { email }
    }).promise();

    if (existingUser.Item) {
      return res.status(400).json({ error: "User already exists" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = Date.now().toString();

    // Save user
    await dynamodb.put({
      TableName: 'Users',
      Item: {
        userId,
        email,
        password: hashedPassword,
        createdAt: new Date().toISOString()
      }
    }).promise();

    res.status(201).json({ message: "User registered successfully" });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Registration failed" });
  }
});

// Login endpoint
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    // Get user
    const user = await dynamodb.get({
      TableName: 'Users',
      Key: { email }
    }).promise();

    if (!user.Item) {
      return res.status(400).json({ error: "User not found" });
    }

    // Check password
    const validPassword = await bcrypt.compare(password, user.Item.password);
    if (!validPassword) {
      return res.status(400).json({ error: "Invalid password" });
    }

    // Generate token
    const token = jwt.sign(
      { userId: user.Item.userId, email: user.Item.email },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token, userId: user.Item.userId });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed" });
  }
});

// Get all conversations for user endpoint
app.get("/api/conversations", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Scan table for conversations belonging to this user
    const params = {
      TableName: 'Conversations',
      FilterExpression: 'userId = :userId',
      ExpressionAttributeValues: {
        ':userId': userId
      }
    };

    const result = await dynamodb.scan(params).promise();

    // Return array of conversation objects with basic info
    const conversations = result.Items.map(item => ({
      conversationId: item.conversationId,
      name: item.name || `Conversation ${item.conversationId}`, // Default name if not set
      messageCount: item.messages ? item.messages.length : 0,
      lastUpdated: item.updatedAt,
      lastMessage: item.messages && item.messages.length > 0
        ? item.messages[item.messages.length - 1].content.substring(0, 100) + (item.messages[item.messages.length - 1].content.length > 100 ? '...' : '')
        : null
    }));

    res.json({ conversations });
  } catch (err) {
    console.error("Get all conversations error:", err);
    res.status(500).json({ error: "Failed to get conversations" });
  }
});

// Update conversation name endpoint
app.put("/api/conversations/:conversationId/name", authenticateToken, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { name } = req.body;
    const userId = req.user.userId;

    if (!name) {
      return res.status(400).json({ error: "Name is required" });
    }

    // Get existing conversation
    const conversation = await dynamodb.get({
      TableName: 'Conversations',
      Key: { conversationId, userId }
    }).promise();

    if (!conversation.Item) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    // Update with new name
    await dynamodb.put({
      TableName: 'Conversations',
      Item: {
        ...conversation.Item,
        name: name,
        updatedAt: new Date().toISOString()
      }
    }).promise();

    res.json({ message: "Conversation name updated successfully" });
  } catch (err) {
    console.error("Update conversation name error:", err);
    res.status(500).json({ error: "Failed to update conversation name" });
  }
});

// Get conversation history endpoint
app.get("/api/conversations/:conversationId", authenticateToken, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user.userId;

    const conversation = await dynamodb.get({
      TableName: 'Conversations',
      Key: { conversationId, userId }
    }).promise();

    if (!conversation.Item) {
      return res.json({ messages: [] });
    }

    res.json({ messages: conversation.Item.messages || [] });
  } catch (err) {
    console.error("Get conversation error:", err);
    res.status(500).json({ error: "Failed to get conversation" });
  }
});

// Save message endpoint
app.post("/api/save-message", authenticateToken, async (req, res) => {
  try {
    const { conversationId, message, role, name } = req.body;
    const userId = req.user.userId;

    if (!conversationId || !message || !role) {
      return res.status(400).json({ error: "Conversation ID, message, and role required" });
    }

    // Get existing conversation
    const conversation = await dynamodb.get({
      TableName: 'Conversations',
      Key: { conversationId, userId }
    }).promise();

    const messages = conversation.Item ? conversation.Item.messages || [] : [];
    messages.push({
      role,
      content: message,
      timestamp: new Date().toISOString()
    });

    // Keep only last 30 messages to fit within Gemini's max_history
    const recentMessages = messages.slice(-30);

    // Prepare conversation data
    const conversationData = {
      conversationId,
      userId,
      messages: recentMessages,
      updatedAt: new Date().toISOString()
    };

    // Add name if provided
    if (name) {
      conversationData.name = name;
    } else if (conversation.Item && conversation.Item.name) {
      // Preserve existing name if not updating
      conversationData.name = conversation.Item.name;
    }

    // Save/update conversation
    await dynamodb.put({
      TableName: 'Conversations',
      Item: conversationData
    }).promise();

    res.json({ message: "Message saved successfully" });
  } catch (err) {
    console.error("Save message error:", err);
    res.status(500).json({ error: "Failed to save message" });
  }
});

// expose a small, safe config endpoint for client-side usage
// WARNING: Do NOT expose your RESTful API Key and Secret in production environment.
app.get("/config", (req, res) => {
  res.json({
    AGORA_APPID: process.env.AGORA_APPID || null,
    AGORA_TOKEN: process.env.AGORA_TOKEN || null,
    GEMINI_KEY: process.env.GEMINI_KEY || null,
    TTS_MINIMAX_KEY: process.env.TTS_MINIMAX_KEY || null,
    TTS_MINIMAX_GROUPID: process.env.TTS_MINIMAX_GROUPID || null,
    AVATAR_AKOOL_KEY: process.env.AVATAR_AKOOL_KEY || null
  });
});

// Proxy: start Convo AI (server calls Agora so browser doesn't need credentials)
app.post("/api/convo-ai/start", async (req, res) => {
  try {
    const appid = process.env.AGORA_APPID;
    const apiKey = process.env.AGORA_REST_KEY;
    const apiSecret = process.env.AGORA_REST_SECRET;
    const geminiKey = process.env.GEMINI_KEY;
    if (!appid || !apiKey || !apiSecret || !geminiKey) {
      return res
        .status(500)
        .json({ error: "Server misconfigured: missing Agora or Gemini credentials" });
    }

    const url = `https://api.agora.io/api/conversational-ai-agent/v2/projects/${appid}/join`;
    const basic = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");

    // Prepare the request body with Gemini integration focused on human rights in the Philippines
    let body = req.body || {};

    // Determine conversation ID - generate if not provided
    let conversationId = req.body.conversationId;
    if (!conversationId) {
      conversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    // Load conversation history if authenticated and create conversation if needed
    let conversationHistory = [];
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let userId = null;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        userId = decoded.userId;

        // Check if conversation exists, create if not
        const existingConversation = await dynamodb.get({
          TableName: 'Conversations',
          Key: { conversationId, userId }
        }).promise();

        if (!existingConversation.Item) {
          // Create empty conversation
          await dynamodb.put({
            TableName: 'Conversations',
            Item: {
              conversationId,
              userId,
              messages: [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            }
          }).promise();
        } else if (existingConversation.Item.messages) {
          conversationHistory = existingConversation.Item.messages.slice(-30); // Last 30 messages
        }
      } catch (err) {
        console.log("No valid auth for history loading");
      }
    }

    // Build system messages with history
    const systemMessage = {
      parts: [
        {
          text: "You are an AI assistant specialized in human rights issues in the Philippines. Your primary focus is to provide accurate, helpful information about human rights, legal protections, advocacy, and support for individuals and communities in the Philippines. Always respond in a respectful, informative manner and prioritize human rights principles. You must be able to understand and respond in English, Tagalog (Filipino), Taglish (code-switching between Tagalog and English), and major Philippine dialects such as Cebuano, Ilocano, Hiligaynon, and others. Detect the user's language or dialect from their input and respond in the same language or a mutually understandable form. If the user mixes languages, respond in Taglish or the dominant language used."
        }
      ],
      role: "user"
    };

    const historyMessages = conversationHistory.map(msg => ({
      parts: [{ text: msg.content }],
      role: msg.role === 'user' ? 'user' : 'model'
    }));

    // Create clean body for Agora API
    const agoraBody = {
      name: conversationId, // Use conversationId as agent name
      properties: {
        channel: req.body.channel,
        token: req.body.token || process.env.AGORA_TOKEN || "", // Agora token for joining
        agent_rtc_uid: "agent_" + String(Date.now()),
        remote_rtc_uids: [req.body.uid], // Listen to the specified user
        enable_string_uid: true, // Enable string UIDs
        idle_timeout: 300, // 5 minutes timeout
        llm: {
          url: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=${geminiKey}`,
          system_messages: [systemMessage, ...historyMessages],
          max_history: 32,
          greeting_message: "Hello! I'm here to assist you with information and support regarding human rights in the Philippines. How can I help you today?",
          failure_message: "I'm sorry, I encountered an issue. Please try again or rephrase your question.",
          params: {
            model: "gemini-2.0-flash"
          },
          style: "gemini"
        }
      }
    };

    // Configure voice input (STT) and output (TTS) with text transcripts
    const ttsKey = process.env.TTS_MINIMAX_KEY;
    const ttsGroupId = process.env.TTS_MINIMAX_GROUPID;
    if (ttsKey && ttsGroupId) {
      agoraBody.properties.tts = {
        vendor: "minimax",
        params: {
          key: ttsKey,
          group_id: ttsGroupId
        }
      };
      agoraBody.properties.asr = {
        vendor: "agora"
      };
      agoraBody.properties.enable_text = true;
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(agoraBody),
    });

    console.log("Convo API URL ->", url);
    console.log("Convo API body ->", JSON.stringify(agoraBody, null, 4));


    const data = await response.text();
    const status = response.status;

    console.log("Convo API response ->", JSON.stringify(data, null, 4));

    try {
      // Parse Agora response and add conversationId
      const agoraResponse = JSON.parse(data);
      const enhancedResponse = {
        ...agoraResponse,
        conversationId: conversationId
      };
      return res.status(status).json(enhancedResponse);
    } catch (e) {
      return res.status(status).send(data);
    }
  } catch (err) {
    console.error("Proxy /api/convo-ai/start error:", err);
    res.status(500).json({ error: String(err) });
  }
});

// Proxy: stop (leave) Convo AI agent
app.post("/api/convo-ai/agents/:agentId/leave", async (req, res) => {
  try {
    const agentId = req.params.agentId;
    const appid = process.env.AGORA_APPID;
    const apiKey = process.env.AGORA_REST_KEY;
    const apiSecret = process.env.AGORA_REST_SECRET;
    if (!appid || !apiKey || !apiSecret) {
      return res
        .status(500)
        .json({ error: "Server misconfigured: missing Agora credentials" });
    }

    const url = `https://api.agora.io/api/conversational-ai-agent/v2/projects/${appid}/agents/${agentId}/leave`;
    const basic = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
      },
    });

    const data = await response.text();
    const status = response.status;
    try {
      return res.status(status).json(JSON.parse(data));
    } catch (e) {
      return res.status(status).send(data);
    }
  } catch (err) {
    console.error("Proxy /api/convo-ai/leave error:", err);
    res.status(500).json({ error: String(err) });
  }
});

const server = app.listen(PORT, () => {
  const actualPort = server.address().port;
  const URL = `http://localhost:${actualPort}`;
  console.info(`\n---------------------------------------\n`);
  console.info(`please visit: ${URL}`);
  console.info(`\n---------------------------------------\n`);
});
