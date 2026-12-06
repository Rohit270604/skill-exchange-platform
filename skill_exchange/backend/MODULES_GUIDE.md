# 📚 Backend Modules Guide (Understandable & Readable Format)

Skill Exchange Platform ke backend ko **4 primary, easy-to-understand modules** me organize kiya gaya hai. 
Har module ka apna **Model** (database table), **Schema** (data validation), **Service** (business logic) aur **Router** (API endpoints) hai.

---

## 🗺️ Module Architecture Overview

```text
backend/app/
├── 🔐 Login & Auth Module:
│   ├── models/user.py             -> User account & credentials
│   ├── schemas/auth.py            -> RegisterRequest, LoginRequest, TokenResponse
│   ├── services/auth_service.py   -> register_user, authenticate_user
│   └── routers/auth.py            -> POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
│
├── 👤 User Profile Module:
│   ├── models/user.py             -> User account & relationships
│   ├── models/profile.py          -> Profile model (bio, photo, experience, location, goals)
│   ├── schemas/user.py            -> UserProfileResponse, UserUpdateRequest
│   ├── services/user_service.py   -> get_user_by_id, get_all_users, update_user_profile
│   └── routers/users.py           -> GET /api/users, GET /api/users/{id}, PUT /api/users/profile
│
├── 💡 Skills Module:
│   ├── models/skill.py            -> Skill (Catalog) & UserSkill (Offered/Wanted)
│   ├── schemas/skill.py           -> SkillCreate, UserSkillCreate, MySkillsResponse
│   ├── services/skill_service.py  -> list_skills, create_skill, add_user_skill, get_user_skills
│   └── routers/skills.py          -> GET /api/skills, POST /api/skills, GET /api/skills/my-skills
│
├── 🤝 Skill Exchange Module:
│   ├── models/exchange.py         -> SkillExchange (Requester, Receiver, Offered/Wanted, Status)
│   ├── schemas/exchange.py        -> ExchangeRequestCreate, ExchangeStatusUpdate, ExchangeResponse
│   ├── services/exchange_service.py -> create_exchange_request, get_user_exchanges, update_exchange_status
│   └── routers/exchanges.py       -> POST /api/exchanges, GET /api/exchanges, PATCH /api/exchanges/{id}/status
│
└── 🎯 Recommendation Module:
    ├── schemas/recommendation.py  -> RecommendationResponse
    ├── services/recommendation_service.py -> calculate_match_score, build_recommendation_reason, get_recommendations
    └── routers/recommendations.py -> GET /api/recommendations
```


---

## 📦 Detailed Modules Breakdown

### 1. 🔐 Login & Authentication Module (`auth`)
- **Purpose**: Users ka registration, login, JWT token generation, aur authentication verify karna.
- **Key Files**:
  - Model: [`app/models/user.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/models/user.py)
  - Schema: [`app/schemas/auth.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/auth.py)
  - Service: [`app/services/auth_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/auth_service.py)
  - Router: [`app/routers/auth.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/routers/auth.py)
- **API Endpoints**:
  | Method | Endpoint | Description | Auth Required |
  | :--- | :--- | :--- | :---: |
  | `POST` | `/api/auth/register` | Naya user account create karna | ❌ No |
  | `POST` | `/api/auth/login` | Email + Password se login karna (JWT token return hota hai) | ❌ No |
  | `GET` | `/api/auth/me` | Current logged-in user ki details fetch karna | ✅ Yes |

---

### 2. 👤 User Profile Module (`profile` & `users`)
- **Purpose**: Logged-in user ka profile dekhna aur customize karna (name, phone, bio, experience level, location, learning goals, photo) tatha community members ke public profiles dekhna.
- **Key Files**:
  - Models: [`app/models/profile.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/models/profile.py), [`app/models/user.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/models/user.py)
  - Schemas: [`app/schemas/profile.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/profile.py), [`app/schemas/user.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/user.py)
  - Services: [`app/services/profile_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/profile_service.py), [`app/services/user_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/user_service.py)
  - Routers: [`app/routers/profile.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/routers/profile.py), [`app/routers/users.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/routers/users.py)
- **API Endpoints**:
  | Method | Endpoint | Description | Auth Required |
  | :--- | :--- | :--- | :---: |
  | `GET` | `/api/profile/me` | Logged-in user ka complete profile aur skills fetch karna | ✅ Yes |
  | `PUT` | `/api/profile/me` | Logged-in user ka profile update karna (name, phone, bio, level, location, goals, photo) | ✅ Yes |
  | `POST` | `/api/profile/me/skills/known` | Logged-in user ke profile me known (teach) skill add karna | ✅ Yes |
  | `DELETE` | `/api/profile/me/skills/known/{skill_id}` | Logged-in user ke profile se known skill remove karna | ✅ Yes |
  | `POST` | `/api/profile/me/skills/wanted` | Logged-in user ke profile me wanted (learn) skill add karna | ✅ Yes |
  | `DELETE` | `/api/profile/me/skills/wanted/{skill_id}` | Logged-in user ke profile se wanted skill remove karna | ✅ Yes |
  | `GET` | `/api/users/{user_id}` | Kisi user ka public profile aur unke skills dekhna (no password_hash) | ❌ No |
  | `GET` | `/api/users` | Platform ke active members ki list dekhna | ❌ No |


---

### 3. 💡 Skills Module (`skills`)
- **Purpose**: Platform par available skills (e.g., Python, React, Guitar, Spanish) ka master catalog aur user ke apne skills (jo wo sikha sakte hain ya sikhna chahte hain) manage karna.
- **Key Files**:
  - Model: [`app/models/skill.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/models/skill.py)
  - Schema: [`app/schemas/skill.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/skill.py)
  - Service: [`app/services/skill_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/skill_service.py)
  - Router: [`app/routers/skills.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/routers/skills.py)
- **API Endpoints**:
  | Method | Endpoint | Description | Auth Required |
  | :--- | :--- | :--- | :---: |
  | `GET` | `/api/skills` | Skills catalog browse karna (optional category, search, limit) | ❌ No |
  | `GET` | `/api/skills/search?q=` | Query string se skills search karna (name, category, description) | ❌ No |
  | `GET` | `/api/skills/categories` | Unique skill categories list fetch karna | ❌ No |
  | `GET` | `/api/skills/{skill_id}` | Specific skill ki details ID se fetch karna | ❌ No |
  | `POST` | `/api/skills` | Catalog me naya skill add karna | ✅ Yes |
  | `GET` | `/api/skills/my-skills` | Apne offered (teach) aur wanted (learn) skills dekhna | ✅ Yes |
  | `POST` | `/api/skills/my-skills` | Apne profile me skill add karna (`offered` ya `wanted`) | ✅ Yes |
  | `DELETE` | `/api/skills/my-skills/{id}` | Apne profile se skill remove karna | ✅ Yes |

---

### 4. 🤝 Skill Exchange Module (`exchanges`)
- **Purpose**: Do users ke beech skill swap proposals send karna, accept/reject karna aur exchange track karna.
- **Example**: Alice Bob ko request bhejti hai: *"Mai aapko Python sikhaungi agar aap mujhe React sikhao"*.
- **Key Files**:
  - Model: [`app/models/exchange.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/models/exchange.py)
  - Schema: [`app/schemas/exchange.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/exchange.py)
  - Service: [`app/services/exchange_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/exchange_service.py)
  - Router: [`app/routers/exchanges.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/routers/exchanges.py)
- **API Endpoints**:
  | Method | Endpoint | Description | Auth Required |
  | :--- | :--- | :--- | :---: |
  | `POST` | `/api/exchanges` | Dusre user ko skill swap proposal bhejna | ✅ Yes |
  | `GET` | `/api/exchanges` | Apni incoming & outgoing exchange proposals list karna | ✅ Yes |
  | `PATCH` | `/api/exchanges/{id}/status` | Proposal ko Accept, Reject, Complete ya Cancel karna | ✅ Yes |

---

### 5. 🛡️ Admin Module (`admin`)
- **Purpose**: Platform administrators ke liye user management, user blocking/unblocking, platform statistics calculation, aur master skills catalog control. Non-admin users ko `403 Forbidden` response milta hai.
- **Key Files**:
  - Router: [`app/routers/admin.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/routers/admin.py)
  - Services: [`app/services/admin_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/admin_service.py), [`app/services/skill_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/skill_service.py)
  - Schemas: [`app/schemas/admin.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/admin.py), [`app/schemas/skill.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/skill.py)
  - Security Dependency: [`app/auth/deps.py` (`require_admin`)](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/auth/deps.py)
  - Tests: [`tests/test_admin_api.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/tests/test_admin_api.py), [`tests/test_admin_skills_api.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/tests/test_admin_skills_api.py)
- **API Endpoints**:
  | Method | Endpoint | Description | Auth Required |
  | :--- | :--- | :--- | :---: |
  | `GET` | `/api/admin/users` | Paged users list fetch karna (supports `page`, `limit`, `search` by name/email) | 🛡️ Admin Only |
  | `GET` | `/api/admin/users/{id}` | Specific user ka detail fetch karna (never exposes password_hash) | 🛡️ Admin Only |
  | `DELETE` | `/api/admin/users/{id}` | Admin dwara user delete karna (self-deletion prohibited) | 🛡️ Admin Only |
  | `PUT` | `/api/admin/users/{id}/block` | Admin dwara user ko block karna (self-block prohibited) | 🛡️ Admin Only |
  | `PUT` | `/api/admin/users/{id}/unblock` | Admin dwara blocked user ko unblock karna | 🛡️ Admin Only |
  | `GET` | `/api/admin/statistics` | System-wide statistics fetch karna (total/active/blocked users, skills, connections, pending requests) | 🛡️ Admin Only |
  | `POST` | `/api/admin/skills` | Admin master catalog me naya skill add karta hai | 🛡️ Admin Only |
  | `PUT` | `/api/admin/skills/{skill_id}` | Admin existing skill ka name, category, description, ya status update karta hai | 🛡️ Admin Only |
  | `DELETE` | `/api/admin/skills/{skill_id}` | Admin skill ko deactivate karta hai (users preserve hote hain) | 🛡️ Admin Only |
  | `GET` | `/api/admin/skills` | Admin all skills (active + inactive) dekh sakta hai | 🛡️ Admin Only |

---

### 6. 🎯 Recommendation Module (`recommendations`)
- **Purpose**: Authenticated user ke wanted skills ke adhar par un members ko recommend karna jo wo skills jante hain.
- **Matching Algorithm**:
  - Transparent & explainable: `Match Score = (Matching Skills / Total Wanted Skills) * 100`
  - Inactive/blocked users aur current user ko automatically exclude karta hai.
  - Human-readable reason generate karta hai (e.g., *"Knows Python and SQL, matching 2 of your 3 wanted skills (66.67% match)."*).
- **Key Files**:
  - Schema: [`app/schemas/recommendation.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/recommendation.py)
  - Service: [`app/services/recommendation_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/recommendation_service.py)
  - Router: [`app/routers/recommendations.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/routers/recommendations.py)
- **API Endpoints**:
  | Method | Endpoint | Description | Auth Required |
  | :--- | :--- | :--- | :---: |
  | `GET` | `/api/recommendations` | Current user ke liye top personalized member recommendations fetch karna | ✅ Yes |

---

### 7. 🤝 Connection Module (`connections`)
- **Purpose**: Users ke beech direct networking, contact requests aur connection management.
- **Model / Table**: `ContactRequest` / `ConnectionRequest` (`connection_requests` table, with `contact_requests` and `connections` views).
- **Status Values**:
  - `pending`: Connection request bheji gayi hai aur receiver ke decision ka wait hai.
  - `accepted`: Request accept ho gayi hai (users are now connected).
  - `rejected`: Request decline kar di gayi hai.
  - `cancelled`: Sender ne apni pending request withdraw/cancel kar li hai.
- **Business Rules Implemented**:
  1. **Self-Request Prevention**: Ek user khud ko connection request nahi bhej sakta (`sender_id != receiver_id` CheckConstraint + Python validation).
  2. **Duplicate Pending Prevention**: Do users ke beech duplicate pending request allow nahi hoti (`uq_pending_connection_request` partial unique index + event listener).
  3. **Valid Users & Foreign Keys**: `sender_id` aur `receiver_id` users table ke valid users hone chahiye (`ondelete="CASCADE"`).
  4. **Blocked/Inactive Accounts Protection**: Blocked (`is_blocked=True` / `role="blocked"`) ya Inactive (`is_active=False`) users ko request nahi bheji ja sakti.
  5. **Timestamp Tracking**: `created_at` aur `updated_at` timestamps automatically maintain hote hain.
- **Key Files**:
  - Model: [`app/models/connection.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/models/connection.py) (Alias: [`app/models/contact_request.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/models/contact_request.py))
  - Schema: [`app/schemas/connection.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/schemas/connection.py)
  - Service: [`app/services/connection_service.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/services/connection_service.py)
  - Router: [`app/routers/connections.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/app/routers/connections.py)
  - Frontend Service: [`frontend/src/services/connectionService.js`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/frontend/src/services/connectionService.js)
  - Tests: [`tests/test_connection_api.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/tests/test_connection_api.py), [`tests/test_connection_model.py`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/backend/tests/test_connection_model.py)
- **API Endpoints**:
  | Method | Endpoint | Description | Auth Required |
  | :--- | :--- | :--- | :---: |
  | `POST` | `/api/connections` | Target user ko connection request bhejna | ✅ Yes |
  | `GET` | `/api/connections/received` | Current user ko aane wali received connection requests list karna | ✅ Yes |
  | `GET` | `/api/connections/sent` | Current user ki bheji hui sent connection requests list karna | ✅ Yes |
  | `PUT` | `/api/connections/{id}/accept` | Receiver dwara connection request accept karna | ✅ Yes (Receiver only) |
  | `PUT` | `/api/connections/{id}/reject` | Receiver dwara connection request reject karna | ✅ Yes (Receiver only) |
  | `DELETE` | `/api/connections/{id}` | Sender dwara pending connection request cancel karna | ✅ Yes (Sender only) |

---

## 🌐 Interactive Swagger API Docs

FastAPI automatically har module ko grouped aur formatted headings ke sath show karta hai:
- URL: **`http://localhost:8000/docs`**
- Wahan har module ke endpoints ke sath input schema, examples aur "Try it out" button available hai.

---

## 💻 Frontend Matching Services

Frontend (`frontend/src/services/`) me bhi backend modules ke sath **1-to-1 matching services** banayi gayi hain:
1. [`authService.js`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/frontend/src/services/authService.js) -> Login & Authentication
2. [`userService.js`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/frontend/src/services/userService.js) -> User Profiles
3. [`skillService.js`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/frontend/src/services/skillService.js) -> Skills Catalog & User Skills
4. [`exchangeService.js`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/frontend/src/services/exchangeService.js) -> Skill Swaps & Requests
5. [`recommendationService.js`](file:///c:/Users/Shivank/OneDrive/Desktop/skill_exchange/frontend/src/services/recommendationService.js) -> Skill Recommendations

