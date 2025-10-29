// Netlify Functions v2: DeepSeek 代理（Request/Response 接口）
export default async (request, context) => {
  const httpMethod = request.method;
  
  // 定义 CORS 头
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  };

  // CORS 预检
  if (httpMethod === 'OPTIONS') {
    return new Response('', {
      status: 200,
      headers: corsHeaders
    });
  }

  // 简易健康检查：GET 返回 200 JSON
  if (httpMethod === 'GET') {
    return new Response(JSON.stringify({ status: 'ok' }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  if (httpMethod !== 'POST') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: corsHeaders
    });
  }

  const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || '';
  if (!DEEPSEEK_API_KEY) {
    console.error('DEEPSEEK_API_KEY 未配置');
    return new Response(
      JSON.stringify({ error: '服务器配置错误: API密钥未设置' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }

  let reqBody;
  try {
    reqBody = await request.json();
  } catch (e) {
    return new Response(
      JSON.stringify({ error: '请求体不是有效的JSON格式' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
}
    );
  }

  // 验证必要参数
  if (!Array.isArray(reqBody.messages) || reqBody.messages.length === 0) {
    return new Response(
      JSON.stringify({ error: 'messages 参数不能为空' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }

  try {
    // 限制最大 tokens，避免长时间生成导致 504
    const MAX_TOKENS_CAP = 800; // 可根据需要调整
    const requestBody = {
      model: reqBody.model || 'deepseek-chat',
      messages: reqBody.messages,
      stream: !!reqBody.stream,
      temperature: typeof reqBody.temperature === 'number' ? reqBody.temperature : 0.7,
      max_tokens: typeof reqBody.max_tokens === 'number'
        ? Math.min(reqBody.max_tokens, MAX_TOKENS_CAP)
        : MAX_TOKENS_CAP,
      ...(reqBody.top_p && { top_p: reqBody.top_p }),
      ...(reqBody.frequency_penalty && { frequency_penalty: reqBody.frequency_penalty }),
      ...(reqBody.presence_penalty && { presence_penalty: reqBody.presence_penalty })
    };

    console.log('发送请求到 DeepSeek API:', {
      model: requestBody.model,
      message_count: requestBody.messages.length,
      stream: requestBody.stream
    });

    // 为上游请求增加超时控制，避免悬挂导致 504
    const controller = new AbortController();
    const timeoutMs = typeof reqBody.timeout_ms === 'number' ? reqBody.timeout_ms : 25000; // 25s 超时
    const timeout = setTimeout(() => controller.abort(new Error('请求超时')), timeoutMs);

    const resp = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      const errorText = await resp.text();
      console.error('DeepSeek API 错误:', resp.status, errorText);
      
      return new Response(errorText, {
        status: resp.status,
        headers: {
          ...corsHeaders,
          'Content-Type': resp.headers.get('Content-Type') || 'application/json'
        }
      });
    }

    // 根据流式/非流式响应返回不同内容
    if (requestBody.stream) {
      // 流式响应 - 直接传递
      return new Response(resp.body, {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive'
        }
      });
    } else {
      // 非流式响应 - 解析为 JSON
      const data = await resp.json();
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json'
        }
      });
    }

  } catch (err) {
    console.error('代理服务器错误:', err);
    const isAbort = (err && (err.name === 'AbortError' || /超时/.test(String(err.message))));
    return new Response(
      JSON.stringify({ 
        error: isAbort ? 'DeepSeek API 请求超时' : '代理服务器错误', 
        message: err.message 
      }),
      {
        status: isAbort ? 504 : 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
};