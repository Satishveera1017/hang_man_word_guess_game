// Canvas Falling Snow Particle Engine
(function () {
    const canvas = document.createElement("canvas");
    canvas.id = "snowCanvas";
    canvas.style.position = "fixed";
    canvas.style.top = "0";
    canvas.style.left = "0";
    canvas.style.width = "100vw";
    canvas.style.height = "100vh";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = "0"; // behind cards, on top of body background
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Particle class
    class Snowflake {
        constructor() {
            this.reset();
        }

        reset() {
            this.x = Math.random() * width;
            this.y = Math.random() * -height; // start off-screen top
            this.size = Math.random() * 3 + 1; // 1px to 4px
            this.speedY = Math.random() * 1.5 + 0.5; // 0.5 to 2.0 speed
            this.speedX = Math.random() * 0.6 - 0.3; // slight sway left/right
            this.density = Math.random() * 20;
            this.opacity = Math.random() * 0.6 + 0.2; // 0.2 to 0.8 transparency
        }

        update() {
            this.y += this.speedY;
            this.x += this.speedX + Math.sin(this.density) * 0.2;
            this.density += 0.01;

            // Reset snowflake if it goes off screen (bottom or sides)
            if (this.y > height || this.x < -10 || this.x > width + 10) {
                this.reset();
                this.y = -5; // start just above screen
            }
        }

        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
            ctx.fill();
        }
    }

    const flakes = [];
    const maxFlakes = 85;

    // Populate initial flakes across screen heights
    for (let i = 0; i < maxFlakes; i++) {
        const flake = new Snowflake();
        flake.y = Math.random() * height; // distribute initially
        flakes.push(flake);
    }

    function animate() {
        ctx.clearRect(0, 0, width, height);

        flakes.forEach((flake) => {
            flake.update();
            flake.draw();
        });

        requestAnimationFrame(animate);
    }

    // Handle resize
    window.addEventListener("resize", () => {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    });

    // Start animation loop
    animate();
})();
