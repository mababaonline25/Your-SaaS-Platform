const admin = require('firebase-admin');

let firebaseApp;

const initializeFirebase = () => {
  if (!admin.apps.length) {
    try {
      const serviceAccount = {
        type: process.env.FIREBASE_TYPE,
        project_id: process.env.FIREBASE_PROJECT_ID,
        private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
        private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        client_email: process.env.FIREBASE_CLIENT_EMAIL,
        client_id: process.env.FIREBASE_CLIENT_ID,
        auth_uri: process.env.FIREBASE_AUTH_URI,
        token_uri: process.env.FIREBASE_TOKEN_URI,
        auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_CERT_URL,
        client_x509_cert_url: process.env.FIREBASE_CLIENT_CERT_URL
      };

      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: process.env.FIREBASE_PROJECT_ID
      });

      console.log('✅ Firebase Admin SDK initialized successfully');
      
    } catch (error) {
      console.error('❌ Firebase initialization error:', error);
      throw error;
    }
  }
  
  return firebaseApp;
};

const getAuth = () => {
  if (!firebaseApp) {
    initializeFirebase();
  }
  return admin.auth();
};

const verifyIdToken = async (idToken) => {
  try {
    const auth = getAuth();
    const decodedToken = await auth.verifyIdToken(idToken);
    return decodedToken;
  } catch (error) {
    console.error('Firebase token verification error:', error.message);
    throw new Error('Invalid authentication token');
  }
};

const getUserByEmail = async (email) => {
  try {
    const auth = getAuth();
    const user = await auth.getUserByEmail(email);
    return user;
  } catch (error) {
    console.error('Firebase get user error:', error.message);
    return null;
  }
};

const createUser = async (userData) => {
  try {
    const auth = getAuth();
    const user = await auth.createUser({
      email: userData.email,
      emailVerified: false,
      phoneNumber: userData.mobileNumber,
      password: userData.password,
      displayName: `${userData.firstName} ${userData.lastName}`,
      disabled: false
    });
    return user;
  } catch (error) {
    console.error('Firebase create user error:', error.message);
    throw error;
  }
};

const updateUser = async (uid, userData) => {
  try {
    const auth = getAuth();
    const user = await auth.updateUser(uid, userData);
    return user;
  } catch (error) {
    console.error('Firebase update user error:', error.message);
    throw error;
  }
};

const deleteUser = async (uid) => {
  try {
    const auth = getAuth();
    await auth.deleteUser(uid);
    return true;
  } catch (error) {
    console.error('Firebase delete user error:', error.message);
    throw error;
  }
};

module.exports = {
  initializeFirebase,
  getAuth,
  verifyIdToken,
  getUserByEmail,
  createUser,
  updateUser,
  deleteUser
};