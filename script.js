const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');

// 游戏参数
const planeWidth = 50;
const planeHeight = 30;
const obstacleWidth = 70;
const obstacleGap = 150;
const obstacleSpeed = 3;
let score = 0;
let gameOver = false;
let animationId;

// 飞机对象
const plane = {
    x: 50,
    y: canvas.height / 2 - planeHeight / 2,
    width: planeWidth,
    height: planeHeight,
    moveUp: function() {
        this.y -= 25;
        if (this.y < 0) this.y = 0;
    },
    moveDown: function() {
        this.y += 25;
        if (this.y > canvas.height - this.height) this.y = canvas.height - this.height;
    },
    draw: function() {
        ctx.fillStyle = '#3498db';
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // 绘制飞机头部
        ctx.fillStyle = '#f39c12';
        ctx.beginPath();
        ctx.moveTo(this.x + this.width, this.y + this.height / 2);
        ctx.lineTo(this.x + this.width + 15, this.y + this.height / 2);
        ctx.stroke();
        
        // 绘制机翼
        ctx.fillStyle = '#2980b9';
        ctx.fillRect(this.x + 10, this.y - 10, 20, 10);
        ctx.fillRect(this.x + 10, this.y + this.height, 20, 10);
    }
};

// 障碍物数组
let obstacles = [];

// 创建障碍物
function createObstacle() {
    const gapPosition = Math.random() * (canvas.height - obstacleGap);
    
    obstacles.push({
        x: canvas.width,
        y: 0,
        width: obstacleWidth,
        height: gapPosition,
        passed: false
    });
    
    obstacles.push({
        x: canvas.width,
        y: gapPosition + obstacleGap,
        width: obstacleWidth,
        height: canvas.height - gapPosition - obstacleGap,
        passed: false
    });
}

// 绘制障碍物
function drawObstacles() {
    ctx.fillStyle = '#e74c3c';
    obstacles.forEach(obstacle => {
        ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    });
}

// 更新障碍物位置
function updateObstacles() {
    for (let i = 0; i < obstacles.length; i++) {
        obstacles[i].x -= obstacleSpeed;
        
        // 检查是否通过了障碍物
        if (!obstacles[i].passed && obstacles[i].x + obstacles[i].width < plane.x) {
            obstacles[i].passed = true;
            if (i % 2 === 0) { // 只在每对障碍物中计算一次分数
                score++;
                scoreElement.textContent = `得分: ${score}`;
            }
        }
        
        // 移除超出屏幕的障碍物
        if (obstacles[i].x + obstacles[i].width < 0) {
            obstacles.splice(i, 1);
            i--;
        }
    }
    
    // 每隔一定距离创建新的障碍物
    if (obstacles.length === 0 || obstacles[obstacles.length - 2].x < canvas.width - 200) {
        createObstacle();
    }
}

// 碰撞检测
function checkCollision() {
    for (let i = 0; i < obstacles.length; i++) {
        const obstacle = obstacles[i];
        if (
            plane.x < obstacle.x + obstacle.width &&
            plane.x + plane.width > obstacle.x &&
            plane.y < obstacle.y + obstacle.height &&
            plane.y + plane.height > obstacle.y
        ) {
            return true;
        }
    }
    return false;
}

// 游戏主循环
function gameLoop() {
    if (gameOver) return;
    
    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 绘制背景
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 更新和绘制障碍物
    updateObstacles();
    drawObstacles();
    
    // 绘制飞机
    plane.draw();
    
    // 检查碰撞
    if (checkCollision()) {
        gameOver = true;
        cancelAnimationFrame(animationId);
        ctx.fillStyle = 'white';
        ctx.font = '30px Arial';
        ctx.fillText('游戏结束!', canvas.width / 2 - 70, canvas.height / 2);
        ctx.font = '20px Arial';
        ctx.fillText(`最终得分: ${score}`, canvas.width / 2 - 60, canvas.height / 2 + 40);
        ctx.fillText('点击屏幕重新开始', canvas.width / 2 - 90, canvas.height / 2 + 80);
        return;
    }
    
    // 继续动画循环
    animationId = requestAnimationFrame(gameLoop);
}

// 点击事件处理
canvas.addEventListener('click', function(e) {
    if (gameOver) {
        // 重置游戏
        obstacles = [];
        score = 0;
        gameOver = false;
        plane.y = canvas.height / 2 - planeHeight / 2;
        scoreElement.textContent = `得分: ${score}`;
        gameLoop();
    } else {
        // 控制飞机上下移动
        const canvasRect = canvas.getBoundingClientRect();
        const clickY = e.clientY - canvasRect.top;
        
        if (clickY < plane.y + plane.height / 2) {
            plane.moveUp();
        } else {
            plane.moveDown();
        }
    }
});

// 开始游戏
gameLoop();