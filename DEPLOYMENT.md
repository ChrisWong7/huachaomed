# 医学文献检索系统部署指南

## 部署架构

本系统采用前后端分离架构：
- 前端：静态HTML页面 (medsearch.html)
- 后端：Node.js代理服务器 (deepseek-proxy.js)

## 1. 部署代理服务器

### 选项A：Vercel部署（推荐）

1. 注册[Vercel账号](https://vercel.com)
2. 安装Vercel CLI: `npm i -g vercel`
3. 在项目目录执行: `vercel`
4. 在Vercel控制台添加环境变量:
   - 名称: `DEEPSEEK_API_KEY`
   - 值: 您的DeepSeek API Key

### 选项B：自行部署

1. 准备Node.js环境(v14+)
2. 安装依赖: `npm install`
3. 设置环境变量: `DEEPSEEK_API_KEY=您的DeepSeek_API_Key`
4. 启动服务: `npm start`
5. 使用PM2等工具保持服务运行

## 2. 修改前端配置

部署代理服务器后，需要修改`medsearch.html`中的代理URL：

```javascript
const DEEPSEEK_CONFIG = {
  // 修改为您的代理服务器URL
  proxyUrl: 'https://your-proxy-url.com/api/deepseek', // 例如: https://deepseek-proxy.vercel.app/api/deepseek
  model: 'deepseek-chat'
};
```

## 3. 部署前端页面

### 选项A：GitHub Pages（免费）

1. 创建GitHub仓库
2. 上传修改后的`medsearch.html`
3. 启用GitHub Pages

### 选项B：Netlify Drop（免费）

1. 访问[Netlify Drop](https://app.netlify.com/drop)
2. 拖放修改后的`medsearch.html`文件

## 安全最佳实践

1. **API Key保护**：
   - 确保API Key仅存储在服务器环境变量中
   - 定期轮换API Key

2. **请求限制**：
   - 在代理服务器添加速率限制防止滥用
   - 考虑添加简单的API密钥验证

3. **监控**：
   - 定期检查API使用情况
   - 设置费用预警

4. **CORS设置**：
   - 限制代理服务器的CORS设置，只允许您的域名访问

## 故障排除

1. 如遇到"AI服务调用失败"错误：
   - 检查代理服务器是否正常运行
   - 验证环境变量中的API Key是否有效
   - 查看代理服务器日志

2. 如遇到跨域(CORS)错误：
   - 确保代理服务器允许前端域名的跨域请求

## 联系支持

如需技术支持，请联系系统管理员。