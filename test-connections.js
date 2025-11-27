const AWS = require('aws-sdk');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Configure AWS
AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION || 'us-east-1'
});

const dynamodb = new AWS.DynamoDB.DocumentClient();
const dynamodbLowLevel = new AWS.DynamoDB();

async function testConnections() {
  console.log('🧪 Testing ACKAI-BE Connections...\n');

  // Test 1: Environment Variables
  console.log('1. Testing Environment Variables...');
  const requiredEnvVars = [
    'AGORA_APPID', 'AGORA_REST_KEY', 'AGORA_REST_SECRET', 'GEMINI_KEY',
    'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'JWT_SECRET'
  ];

  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
  if (missingVars.length > 0) {
    console.log('❌ Missing environment variables:', missingVars.join(', '));
    return;
  }
  console.log('✅ All required environment variables are set');

  // Test 2: AWS SDK Connection
  console.log('\n2. Testing AWS SDK Connection...');
  try {
    const sts = new AWS.STS();
    const identity = await sts.getCallerIdentity().promise();
    console.log('✅ AWS SDK connected successfully');
    console.log('   Account ID:', identity.Account);
    console.log('   Region:', process.env.AWS_REGION || 'us-east-1');
  } catch (error) {
    console.log('❌ AWS SDK connection failed:', error.message);
    return;
  }

  // Test 3: DynamoDB Tables
  console.log('\n3. Testing DynamoDB Tables...');
  const tables = ['Users', 'Conversations'];

  for (const tableName of tables) {
    try {
      await dynamodbLowLevel.describeTable({ TableName: tableName }).promise();
      console.log(`✅ Table '${tableName}' exists`);
    } catch (error) {
      if (error.code === 'ResourceNotFoundException') {
        console.log(`❌ Table '${tableName}' does not exist`);
        console.log(`   Please create it in AWS DynamoDB Console`);
      } else {
        console.log(`❌ Error checking table '${tableName}':`, error.message);
      }
    }
  }

  // Test 4: JWT Secret
  console.log('\n4. Testing JWT Configuration...');
  try {
    const testToken = jwt.sign({ test: 'data' }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const decoded = jwt.verify(testToken, process.env.JWT_SECRET);
    console.log('✅ JWT signing and verification working');
  } catch (error) {
    console.log('❌ JWT configuration error:', error.message);
    return;
  }

  // Test 5: Bcrypt
  console.log('\n5. Testing Bcrypt...');
  try {
    const hash = await bcrypt.hash('testpassword', 10);
    const isValid = await bcrypt.compare('testpassword', hash);
    if (isValid) {
      console.log('✅ Bcrypt hashing and comparison working');
    } else {
      console.log('❌ Bcrypt comparison failed');
    }
  } catch (error) {
    console.log('❌ Bcrypt error:', error.message);
    return;
  }

  // Test 6: Basic DynamoDB Operations
  console.log('\n6. Testing DynamoDB Operations...');
  try {
    // Test put/get operation
    const testItem = {
      TableName: 'Users',
      Item: {
        email: 'test@example.com',
        userId: 'test_user',
        password: 'hashed_password',
        createdAt: new Date().toISOString()
      }
    };

    await dynamodb.put(testItem).promise();
    console.log('✅ DynamoDB put operation successful');

    const getResult = await dynamodb.get({
      TableName: 'Users',
      Key: { email: 'test@example.com' }
    }).promise();

    if (getResult.Item) {
      console.log('✅ DynamoDB get operation successful');
      // Clean up test data
      await dynamodb.delete({
        TableName: 'Users',
        Key: { email: 'test@example.com' }
      }).promise();
      console.log('✅ Test data cleaned up');
    } else {
      console.log('❌ DynamoDB get operation failed');
    }
  } catch (error) {
    console.log('❌ DynamoDB operations failed:', error.message);
  }

  // Test 7: Server Dependencies
  console.log('\n7. Testing Server Dependencies...');
  try {
    const express = require('express');
    const app = express();
    console.log('✅ Express loaded successfully');

    // Test fetch (Node 18+ built-in)
    if (typeof fetch === 'function') {
      console.log('✅ Fetch API available');
    } else {
      console.log('❌ Fetch API not available (requires Node 18+)');
    }
  } catch (error) {
    console.log('❌ Server dependencies error:', error.message);
  }

  console.log('\n🎉 Connection tests completed!');
  console.log('\n📋 Next steps:');
  console.log('1. Ensure DynamoDB tables are created if missing');
  console.log('2. Run: npm start');
  console.log('3. Test API endpoints with Postman (see README.md)');
}

// Run tests
testConnections().catch(console.error);