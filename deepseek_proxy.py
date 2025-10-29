#!/usr/bin/env python3
"""
DeepSeek API 代理服务器 - Python版本
用于保护API Key并提供CORS支持
"""

import json
import os
import sys
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import threading

class DeepSeekProxyHandler(BaseHTTPRequestHandler):
    def _set_cors_headers(self):
        """设置CORS头部"""
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    
    def do_OPTIONS(self):
        """处理预检请求"""
        self.send_response(200)
        self._set_cors_headers()
        self.end_headers()
    
    def do_GET(self):
        """处理GET请求"""
        if self.path == '/health':
            self.send_response(200)
            self._set_cors_headers()
            self.send_header('Content-Type', 'text/plain')
            self.end_headers()
            self.wfile.write(b'ok')
        else:
            self.send_response(404)
            self._set_cors_headers()
            self.end_headers()
    
    def do_POST(self):
        """处理POST请求"""
        if self.path == '/api/deepseek':
            try:
                # 读取请求体
                content_length = int(self.headers.get('Content-Length', 0))
                post_data = self.rfile.read(content_length)
                
                # 解析JSON
                request_data = json.loads(post_data.decode('utf-8'))
                
                # 检查API Key
                api_key = os.environ.get('DEEPSEEK_API_KEY')
                if not api_key:
                    self.send_response(500)
                    self._set_cors_headers()
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    error_response = {
                        'error': 'API key not configured',
                        'message': '请设置环境变量 DEEPSEEK_API_KEY'
                    }
                    self.wfile.write(json.dumps(error_response).encode('utf-8'))
                    return
                # 记录掩码后的Key，便于排查
                safe_key = api_key[:3] + '...' + api_key[-4:]
                print(f"[Proxy] 使用API Key: {safe_key}")
                
                # 构建DeepSeek API请求（官方v1端点）
                deepseek_url = 'https://api.deepseek.com/v1/chat/completions'
                deepseek_data = {
                    'model': request_data.get('model', 'deepseek-chat'),
                    'messages': request_data.get('messages', []),
                    'temperature': request_data.get('temperature', 0.7),
                    'max_tokens': request_data.get('max_tokens', 2000)
                }
                
                # 发送请求到DeepSeek
                req = Request(deepseek_url)
                req.add_header('Content-Type', 'application/json')
                req.add_header('Authorization', f'Bearer {api_key}')
                req.data = json.dumps(deepseek_data).encode('utf-8')
                
                try:
                    with urlopen(req) as response:
                        response_data = response.read()
                        
                    # 返回成功响应
                    self.send_response(200)
                    self._set_cors_headers()
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(response_data)
                    
                except HTTPError as e:
                    # DeepSeek API错误
                    error_data = e.read().decode('utf-8')
                    self.send_response(e.code)
                    self._set_cors_headers()
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    
                    try:
                        error_json = json.loads(error_data)
                        self.wfile.write(json.dumps(error_json).encode('utf-8'))
                    except:
                        error_response = {
                            'error': 'DeepSeek API error',
                            'message': f'HTTP {e.code}: {error_data}'
                        }
                        self.wfile.write(json.dumps(error_response).encode('utf-8'))
                
            except json.JSONDecodeError:
                self.send_response(400)
                self._set_cors_headers()
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                error_response = {
                    'error': 'Invalid JSON',
                    'message': '请求体必须是有效的JSON格式'
                }
                self.wfile.write(json.dumps(error_response).encode('utf-8'))
                
            except Exception as e:
                self.send_response(500)
                self._set_cors_headers()
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                error_response = {
                    'error': 'Internal server error',
                    'message': str(e)
                }
                self.wfile.write(json.dumps(error_response).encode('utf-8'))
        else:
            self.send_response(404)
            self._set_cors_headers()
            self.end_headers()
    
    def log_message(self, format, *args):
        """自定义日志格式"""
        print(f"[{self.date_time_string()}] {format % args}")

def run_server(port=3000):
    """启动代理服务器"""
    server_address = ('', port)
    httpd = HTTPServer(server_address, DeepSeekProxyHandler)
    
    print(f"🚀 DeepSeek代理服务器启动成功!")
    print(f"📍 监听地址: http://localhost:{port}")
    print(f"🔍 健康检查: http://localhost:{port}/health")
    print(f"🤖 API端点: http://localhost:{port}/api/deepseek")
    print(f"⚠️  请确保设置环境变量: DEEPSEEK_API_KEY")
    print(f"🛑 按 Ctrl+C 停止服务器")
    print("-" * 50)
    
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n🛑 服务器已停止")
        httpd.server_close()

if __name__ == '__main__':
    port = 3000
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            print("端口号必须是数字")
            sys.exit(1)
    
    run_server(port)