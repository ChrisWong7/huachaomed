/**
 * DeepSeek API 代理服务器
 * 
 * 这个轻量级代理服务器用于保护 DeepSeek API Key，避免在前端暴露
 * 使用方法：
 * 1. 在服务器环境变量中设置 DEEPSEEK_API_KEY
 * 2. 运行 node deepseek-proxy.js
 * 3. 服务器将在 3000 端口启动
 */

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const app = express();
const PORT = process.env.PORT || 3000;

// 从环境变量获取 API Key
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

// 中间件
app.use(cors());
app.use(express.json());

// 健康检查端点
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// 预检 OPTIONS
app.options('/api/deepseek', (req, res) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  });
  res.status(200).end();
});

// DeepSeek API 代理端点
app.post('/api/deepseek', async (req, res) => {
  // 从环境变量或请求头读取 API Key（优先环境变量）
  const authHeader = (req.headers['authorization'] || '').toString();
  let headerKey = '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    headerKey = authHeader.slice(7).trim();
  }
  const headerKey2 = (req.headers['x-deepseek-api-key'] || '').toString().trim();
  const apiKey = DEEPSEEK_API_KEY || headerKey || headerKey2;
  const mask = (k) => k ? (k.slice(0,3) + '...' + k.slice(-4)) : '';
  console.log(`[Proxy] Key source: ${DEEPSEEK_API_KEY ? 'env' : headerKey ? 'auth' : headerKey2 ? 'x-deepseek-api-key' : 'none'} ${apiKey ? '('+mask(apiKey)+')' : ''}`);
  if (!apiKey) {
    return res.status(500).json({ 
      error: 'API Key 未配置，请在服务器环境变量中设置 DEEPSEEK_API_KEY，或在请求头传递 Authorization: Bearer <KEY>' 
    });
  }

  try {
    // 从请求中获取必要参数
    const { messages, temperature = 0.7, max_tokens = 800, stream = false, model = 'deepseek-chat' } = req.body;
    
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: '请求格式错误，缺少 messages 数组' });
    }

    const payload = {
      model,
      messages,
      temperature,
      max_tokens: Math.min(Number(max_tokens) || 800, 800),
      ...(stream ? { stream: true } : {})
    };

    // 流式转发（SSE）
    if (stream) {
      const upstream = await axios({
        method: 'post',
        url: 'https://api.deepseek.com/v1/chat/completions',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        data: payload,
        responseType: 'stream',
        timeout: 25000
      });

      res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      });

      upstream.data.on('error', (err) => {
        console.error('DeepSeek 流错误:', err.message);
        // SSE 错误用 JSON 返回一条事件
        try {
          res.write(`data: ${JSON.stringify({ error: 'stream_error', message: err.message })}\n\n`);
        } catch {}
        res.end();
      });

      upstream.data.pipe(res);
      return;
    }

    // 非流式：一次性返回 JSON
    const response = await axios.post(
      'https://api.deepseek.com/v1/chat/completions',
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        timeout: 25000
      }
    );

    res.json(response.data);
  } catch (error) {
    console.error('DeepSeek API 调用失败:', error.response?.data || error.message);
    
    // 返回适当的错误信息
    res.status(error.response?.status || 500).json({
      error: '调用 DeepSeek API 失败',
      message: error.response?.data?.error?.message || error.message
    });
  }
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`DeepSeek 代理服务器运行在 http://localhost:${PORT}`);
  console.log(`API Key 状态: ${DEEPSEEK_API_KEY ? '已配置' : '未配置 - 请设置 DEEPSEEK_API_KEY 环境变量'}`);
});