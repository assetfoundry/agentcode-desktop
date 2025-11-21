const { Server } = require('socket.io');

const io = new Server(3000, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('message', (data) => {
    console.log('Received message:', data);
    
    // Echo back
    socket.emit('agent:response', {
      original: data,
      response: 'Message received and processed',
      timestamp: Date.now()
    });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

console.log('Cloud Agent test server running on http://localhost:3000');
