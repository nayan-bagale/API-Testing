import { OpenAPIHono } from '@hono/zod-openapi'
import { swaggerUI } from '@hono/swagger-ui'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { GETTING_STARTED } from './guide'
import { registerAccountRoutes } from './routes/accounts'
import { registerTransferRoutes } from './routes/transfers'
import { registerTodoRoutes } from './routes/todos'

const app = new OpenAPIHono({
  defaultHook: (result, c) => {
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : 'request',
        message: issue.message,
      }))
      return c.json({ error: 'Validation failed', details }, 400)
    }
  },
})

app.use('*', logger())
app.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
  })
)

registerAccountRoutes(app)
registerTransferRoutes(app)
registerTodoRoutes(app)

app.doc('/openapi.json', {
  openapi: '3.0.0',
  info: {
    title: 'API Testing Practice: Banking + Todos',
    version: '1.0.0',
    description: GETTING_STARTED,
  },
  servers: [{ url: '/' }],
  tags: [
    { name: 'Accounts', description: 'Open accounts, check balances, deposit, withdraw, freeze and close.' },
    { name: 'Transfers', description: 'Move money from one account to another.' },
    { name: 'Todos', description: 'A simple to-do list for practicing basic CRUD.' },
  ],
})

app.get(
  '/docs',
  swaggerUI({
    url: '/openapi.json',
    tryItOutEnabled: true,
    displayRequestDuration: true,
    docExpansion: 'list',
    defaultModelsExpandDepth: -1,
  })
)

app.get('/', (c) => c.redirect('/docs', 302))

app.notFound((c) =>
  c.json({ error: 'Not Found', message: `No route for ${c.req.path}` }, 404)
)

app.onError((err, c) => {
  console.error(err)
  return c.json(
    { error: 'Internal Server Error', message: 'An unexpected error occurred' },
    500
  )
})

export default app
