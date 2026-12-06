/**
 * Beginner guide shown at the top of Swagger UI (/docs).
 * Written in Markdown; Swagger UI renders it above the route list.
 */
export const GETTING_STARTED = `
Welcome! This is a **practice API**. Nothing here is real money, and you cannot break anything.
All data lives in memory and resets when the server restarts.

---

## 1. How to use this page

Every route below is a box you can open. Inside each box:

1. Click the route (for example **POST /accounts**) to open it.
2. Read the **How to test** steps in its description.
3. If the route needs a body, use the **Examples** dropdown above the body box to pick a ready request.
   - ✅ examples should **pass**.
   - ❌ examples should **fail**, and the label tells you which status code to expect.
4. If the route has an \`id\` box, type an id like \`ACC-1001\`.
5. Click the blue **Execute** button.
6. Scroll down to **Server response**:
   - **Code** is the status code (200, 404, ...).
   - **Response body** is the JSON the server sent back.
   - **Response headers** are extra details.

**Try it out** is already switched on, so you can type straight away.

---

## 2. Status codes in this API

- **200 OK**: worked, here is the data.
- **201 Created**: worked, something new was created.
- **204 No Content**: worked, and there is nothing to send back (empty body).
- **400 Bad Request**: your request is wrong (missing field, bad number, wrong format). Read \`details\` to see which field.
- **404 Not Found**: the thing you asked for does not exist.
- **409 Conflict**: the request is fine, but the current state does not allow it (account frozen, closed, or still has money).
- **422 Unprocessable Entity**: the request is fine, but a business rule says no (not enough money).

---

## 3. Money is in paise

All amounts are **whole numbers in paise**. 100 paise = ₹1.

- \`50000\` = ₹500
- \`100000\` = ₹1,000
- \`10000000\` = ₹1,00,000 (the most allowed in one request)

Responses also show \`balanceFormatted\` like \`₹25,000.00\` so you can read it easily.

---

## 4. Banking rules

- Amount must be more than 0, a whole number, and at most ₹1,00,000.
- You cannot take out more money than the balance.
- A **savings** account must always keep at least **₹500**.
- A **frozen** or **closed** account cannot send or receive money.
- You can close an account only when its balance is ₹0.
- You cannot transfer to the same account.

---

## 5. Sample data

These exist from the start:

- \`ACC-1001\`: Asha Verma, savings, ₹25,000
- \`ACC-1002\`: Rahul Mehta, current, ₹5,000
- Todo \`1\`: "Learn API testing"

---

## 6. Step by step: Banking

Do these in order. Each step says what you should see.

1. **GET /accounts**: Execute. You see the 2 sample accounts. → **200**
2. **POST /accounts**: pick **✅ Savings account with ₹1,000**. Note the new \`id\` (like \`ACC-1003\`). → **201**
3. **GET /accounts/{id}**: use your new id. Balance is \`100000\`. → **200**
4. **POST /accounts/{id}/deposit**: your id, pick **✅ ₹500**. Balance is now \`150000\`. → **200**
5. **POST /accounts/{id}/withdraw**: your id, pick **❌ More than balance**. → **422 Insufficient funds**
6. **POST /transfers**: pick **✅ ₹1,000 from ACC-1001 to ACC-1002**. → **201**
7. **GET /accounts/{id}/transactions**: id \`ACC-1001\`. The transfer is at the top. → **200**
8. **PATCH /accounts/{id}**: id \`ACC-1002\`, pick **✅ Freeze account**. → **200**
9. **POST /accounts/{id}/deposit**: id \`ACC-1002\`, pick **✅ ₹500**. → **409** (frozen)
10. **PATCH /accounts/{id}**: id \`ACC-1002\`, pick **✅ Unfreeze account**. → **200**
11. **DELETE /accounts/{id}**: id \`ACC-1001\`. → **409** (still has money)
12. **GET /accounts/{id}**: id \`ACC-9999\`. → **404**

---

## 7. Step by step: Todos

1. **GET /todos**: Execute. You see the sample todo. → **200**
2. **POST /todos**: pick **✅ New todo**. Note the new \`id\`. → **201**
3. **GET /todos/{id}**: use your new id. → **200**
4. **PUT /todos/{id}**: your id, pick **✅ Mark as done**. \`completed\` is now \`true\`. → **200**
5. **DELETE /todos/{id}**: your id. Body is empty. → **204**
6. **GET /todos/{id}**: same id again. It is gone. → **404**

---

## 8. Want to use curl or Postman instead?

Click **/openapi.json** under the title. You can import that file into Postman or any API tool and get every route ready to use.
`
