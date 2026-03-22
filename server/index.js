import createApp from './app.js'

const PORT = 3001
const app = createApp()

app.listen(PORT, () => console.log(`服务已启动: http://localhost:${PORT}`))
