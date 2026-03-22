import express from 'express'
import cors from 'cors'
import registerTaskRoutes from './routes/tasks.js'
import registerPlanningRoutes from './routes/planning.js'
import registerInsightsRoutes from './routes/insights.js'
import registerLibraryRoutes from './routes/library.js'

export function createApp() {
  const app = express()

  app.use(cors())
  app.use(express.json({ limit: '50mb' }))

  registerTaskRoutes(app)
  registerPlanningRoutes(app)
  registerInsightsRoutes(app)
  registerLibraryRoutes(app)

  app.use((err, req, res, next) => {
    console.error(err)
    if (res.headersSent) return next(err)
    res.status(500).json({ error: '服务器开小差了，请稍后再试' })
  })

  return app
}

export default createApp
