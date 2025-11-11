curl -X POST http://localhost:3000/api/image/generate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "low-motion shot of coffee cup tipping over on a laptop keyboard in a dark apartment, droplets suspended in air"
  }'