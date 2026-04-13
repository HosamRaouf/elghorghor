#!/bin/bash

PORT=5000

# Find and kill any process using port 5000
PID=$(lsof -ti:$PORT)
if [ ! -z "$PID" ]; then
    echo "Port $PORT is in use by PID $PID. Stopping it..."
    kill -9 $PID
fi

echo "Starting Interactive Wall Studio at http://localhost:$PORT"
echo "Open your browser: http://localhost:$PORT/interactive_wall_control.html"

python3 -m http.server $PORT
