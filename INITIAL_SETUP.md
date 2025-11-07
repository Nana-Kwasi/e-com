# Initial Super User Setup

Since the seller portal doesn't allow public signup (seller onboarding is done by Super Users and Admins), you need to create the initial Super User account manually through Firebase Console.

## Steps to Create Initial Super User

### 1. Create User Account in Firebase Authentication

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Navigate to **Authentication** → **Users**
4. Click **Add user**
5. Enter:
   - **Email**: `franciskontoh4@gmail.com`
   - **Password**: `0000000000`
6. Click **Add user**

### 2. Create User Document in Firestore

1. Go to **Firestore Database** in Firebase Console
2. Navigate to the `users` collection
3. Create a new document with the **Document ID** matching the **User UID** from Authentication
   - You can find the User UID in Authentication → Users → click on the user → copy the UID

4. Add the following fields to the document:

```json
{
  "id": "<USER_UID>",image.png
  "email": "franciskontoh4@gmail.com",
  "name": "Super Admin",
  "role": "seller",
  "sellerRole": "super_user",
  "businessName": "Platform Admin",
  "phone": "",
  "address": "",
  "isApproved": true,
  "createdAt": "<TIMESTAMP>",
  "updatedAt": "<TIMESTAMP>"
}
```

**Important Fields:**
- `id`: Must match the User UID from Authentication
- `sellerRole`: Set to `"super_user"` (this grants all permissions)
- `role`: Set to `"seller"` (indicates this is a seller account)
- `isApproved`: Set to `true` (required for seller accounts)

### 3. Login to Seller Portal

1. Go to http://localhost:3001/login
2. Enter:
   - **Email**: `franciskontoh4@gmail.com`
   - **Password**: `0000000000`
3. You should now have access to all super user features:
   - User Management (add/edit sellers)
   - System Settings
   - Payout Management
   - Analytics & Reports
   - Product Approval
   - Order Management

## Initial Super User Credentials

- **Email**: `franciskontoh4@gmail.com`
- **Password**: `0000000000`

Set up the Firestore document as shown above with `sellerRole: "super_user"`.

## Adding Additional Sellers

Once logged in as Super User:
1. Navigate to **Users** page in the seller portal
2. Use the interface to add new sellers (when implemented)
3. Or manually create users in Firebase following the same process but with:
   - `sellerRole: "admin"` or `"normal_seller"` (instead of `"super_user"`)

