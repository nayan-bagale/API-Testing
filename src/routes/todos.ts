import { createRoute, z, type OpenAPIHono } from '@hono/zod-openapi'
import {
  CreateTodoSchema,
  NotFoundSchema,
  TodoIdParamSchema,
  TodoListSchema,
  TodoSchema,
  ValidationErrorResponseSchema,
} from '../schemas'

export type Todo = z.infer<typeof TodoSchema>

// One sample todo so beginners can start with a GET request
const todos: Todo[] = [{ id: 1, title: 'Learn API testing', completed: false }]
let nextId = 2

function findTodo(id: number): Todo | undefined {
  return todos.find((todo) => todo.id === id)
}

const idParams = z.object({ id: TodoIdParamSchema })

const notFoundResponse = {
  content: {
    'application/json': {
      schema: NotFoundSchema,
      example: { error: 'Not Found', message: 'Todo not found' },
    },
  },
  description: 'Todo not found',
} as const

// GET /todos — list all in-memory todos
const listTodosRoute = createRoute({
  method: 'get',
  path: '/todos',
  tags: ['Todos'],
  summary: 'List todos',
  description: `Returns every todo stored in memory (resets when the Worker restarts).

**How to test**
1. Click **Execute**. Expect **200** and a list with the sample todo.
2. Create a todo with POST, then call this again. Your todo is in the list.`,
  responses: {
    200: {
      content: {
        'application/json': {
          schema: TodoListSchema,
          example: [{ id: 1, title: 'Learn API testing', completed: false }],
        },
      },
      description: 'Array of todos',
    },
  },
})

// POST /todos — create a todo
const createTodoRoute = createRoute({
  method: 'post',
  path: '/todos',
  tags: ['Todos'],
  summary: 'Create todo',
  description: `Adds a new todo with a generated id.

**How to test**
1. Pick **✅ New todo** from the Examples dropdown and click **Execute**.
2. Expect **201 Created**. Copy the \`id\` from the response.
3. Try each **❌** example. Each one gives **400** with a \`details\` list.`,
  request: {
    body: {
      content: {
        'application/json': {
          schema: CreateTodoSchema,
          examples: {
            valid: {
              summary: '✅ New todo',
              value: { title: 'Practice POST requests', completed: false },
            },
            titleOnly: { summary: '✅ Only a title', value: { title: 'Read the docs' } },
            emptyTitle: { summary: '❌ Empty title → 400', value: { title: '' } },
            missingTitle: { summary: '❌ Missing title → 400', value: { completed: true } },
            badCompleted: {
              summary: '❌ completed as text → 400',
              value: { title: 'Test types', completed: 'yes' },
            },
          },
        },
      },
      required: true,
    },
  },
  responses: {
    201: {
      content: {
        'application/json': {
          schema: TodoSchema,
          example: { id: 1, title: 'Practice POST requests', completed: false },
        },
      },
      description: 'Todo created',
    },
    400: {
      content: {
        'application/json': {
          schema: ValidationErrorResponseSchema,
          example: {
            error: 'Validation failed',
            details: [{ field: 'title', message: 'String must contain at least 1 character(s)' }],
          },
        },
      },
      description: 'Validation error',
    },
  },
})

// GET /todos/:id — fetch one todo by id
const getTodoRoute = createRoute({
  method: 'get',
  path: '/todos/{id}',
  tags: ['Todos'],
  summary: 'Get todo by id',
  description: `Returns a single todo or 404 if the id does not exist.

**How to test**
1. Type \`1\` in \`id\` and Execute. Expect **200**.
2. Type \`999\`. Expect **404 Not Found**.
3. Type \`abc\`. Expect **400** (id must be a positive number).`,
  request: { params: idParams },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: TodoSchema,
          example: { id: 1, title: 'Learn API testing', completed: false },
        },
      },
      description: 'Todo found',
    },
    400: {
      content: { 'application/json': { schema: ValidationErrorResponseSchema } },
      description: 'Invalid id',
    },
    404: notFoundResponse,
  },
})

// PUT /todos/:id — replace todo fields
const updateTodoRoute = createRoute({
  method: 'put',
  path: '/todos/{id}',
  tags: ['Todos'],
  summary: 'Update todo',
  description: `Updates title and completed flag for an existing todo. \`title\` is required.

**How to test**
1. \`id\` = \`1\`, pick **✅ Mark as done**, Execute. Expect **200** and \`completed: true\`.
2. Pick **❌ Empty title**. Expect **400**.
3. Use \`id\` = \`999\`. Expect **404**.`,
  request: {
    params: idParams,
    body: {
      content: {
        'application/json': {
          schema: CreateTodoSchema,
          examples: {
            done: {
              summary: '✅ Mark as done',
              value: { title: 'Learn API testing', completed: true },
            },
            rename: { summary: '✅ Change title', value: { title: 'Learn API testing well' } },
            emptyTitle: { summary: '❌ Empty title → 400', value: { title: '' } },
          },
        },
      },
      required: true,
    },
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: TodoSchema,
          example: { id: 1, title: 'Updated title', completed: true },
        },
      },
      description: 'Todo updated',
    },
    400: {
      content: { 'application/json': { schema: ValidationErrorResponseSchema } },
      description: 'Validation error',
    },
    404: notFoundResponse,
  },
})

// DELETE /todos/:id — remove a todo
const deleteTodoRoute = createRoute({
  method: 'delete',
  path: '/todos/{id}',
  tags: ['Todos'],
  summary: 'Delete todo',
  description: `Deletes a todo by id.

**How to test**
1. Create a todo first and copy its \`id\`.
2. Use that \`id\` here and Execute. Expect **204 No Content** (empty body).
3. Execute again with the same \`id\`. Expect **404**, because it is already gone.`,
  request: { params: idParams },
  responses: {
    204: {
      description: 'Todo deleted',
    },
    400: {
      content: { 'application/json': { schema: ValidationErrorResponseSchema } },
      description: 'Invalid id',
    },
    404: notFoundResponse,
  },
})

export function registerTodoRoutes(app: OpenAPIHono) {
  app.openapi(listTodosRoute, (c) => c.json(todos, 200))

  app.openapi(createTodoRoute, (c) => {
    const input = c.req.valid('json')
    const todo: Todo = {
      id: nextId++,
      title: input.title,
      completed: input.completed ?? false,
    }
    todos.push(todo)
    return c.json(todo, 201)
  })

  app.openapi(getTodoRoute, (c) => {
    const { id } = c.req.valid('param')
    const todo = findTodo(id)
    if (!todo) {
      return c.json({ error: 'Not Found' as const, message: 'Todo not found' }, 404)
    }
    return c.json(todo, 200)
  })

  app.openapi(updateTodoRoute, (c) => {
    const { id } = c.req.valid('param')
    const todo = findTodo(id)
    if (!todo) {
      return c.json({ error: 'Not Found' as const, message: 'Todo not found' }, 404)
    }
    const input = c.req.valid('json')
    todo.title = input.title
    todo.completed = input.completed ?? todo.completed
    return c.json(todo, 200)
  })

  app.openapi(deleteTodoRoute, (c) => {
    const { id } = c.req.valid('param')
    const index = todos.findIndex((todo) => todo.id === id)
    if (index === -1) {
      return c.json({ error: 'Not Found' as const, message: 'Todo not found' }, 404)
    }
    todos.splice(index, 1)
    return c.body(null, 204)
  })
}
