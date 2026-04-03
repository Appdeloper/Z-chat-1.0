// =====================================================================
// Z CHAT - CYBERPUNK SOCIAL NETWORK
// =====================================================================

// Firebase Configuration
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getDatabase, ref, push, onValue, remove, serverTimestamp, set, onDisconnect, get, update, off } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyAhZXEXJmLaxcnz7nTKuwhDhSuYQSKtBQs",
    authDomain: "z-chat11.firebaseapp.com",
    databaseURL: "https://z-chat11-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "z-chat11",
    storageBucket: "z-chat11.firebasestorage.app",
    messagingSenderId: "373379915510",
    appId: "1:373379915510:web:8b4b4502f6facb40c6d6d7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// =====================================================================
// APP STATE & DOM ELEMENTS
// =====================================================================
let currentUsername = localStorage.getItem('zchat_username') || null;
let currentChatId = null; // For private chats and groups
let currentChatType = null; // 'private' or 'group'
let messagesData = [];
let friendsList = [];
let groupsList = [];
let chatsList = [];
let typingTimeouts = {};
let isOnline = false;

// DOM Elements
const authScreen = document.getElementById('auth-screen');
const appScreen = document.getElementById('app-screen');
const usernameInput = document.getElementById('username-input');
const loginBtn = document.getElementById('login-btn');
const googleLoginBtn = document.getElementById('google-login-btn');
const displayUsername = document.getElementById('display-username');
const profileAvatar = document.getElementById('profile-avatar');
const statusBtn = document.getElementById('status-btn');
const streakCounter = document.getElementById('streak-counter');

// Sidebar
const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
const sidebar = document.getElementById('sidebar');
const tabChats = document.getElementById('tab-chats');
const tabGroups = document.getElementById('tab-groups');
const tabFriends = document.getElementById('tab-friends');
const searchInput = document.getElementById('search-input');
const chatsListEl = document.getElementById('chats-list');
const groupsListEl = document.getElementById('groups-list');
const friendsListEl = document.getElementById('friends-list');
const createGroupBtn = document.getElementById('create-group-btn');
const zScannerBtn = document.getElementById('z-scanner-btn');

// Chat Area
const chatName = document.getElementById('chat-name');
const chatStatus = document.getElementById('chat-status');
const chatAvatar = document.getElementById('chat-avatar');
const messagesContainer = document.getElementById('messages-container');
const typingIndicator = document.getElementById('typing-indicator');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const emojiBtn = document.getElementById('emoji-btn');
const imageBtn = document.getElementById('image-btn');
const emojiPicker = document.getElementById('emoji-picker');

// Modals
const statusModal = document.getElementById('status-modal');
const scannerModal = document.getElementById('scanner-modal');
const closeStatusModal = document.getElementById('close-status-modal');
const closeScannerModal = document.getElementById('close-scanner-modal');
const statusInput = document.getElementById('status-input');
const saveStatusBtn = document.getElementById('save-status-btn');
const quickStatusBtns = document.querySelectorAll('.quick-status-btn');

// Sounds
const notifySound = document.getElementById('notify-sound');
const imageUploadInput = document.getElementById('image-upload-input');
const themeSwitcherBtn = document.getElementById('theme-switcher-btn');

let currentTheme = localStorage.getItem('zchat_theme') || 'neon';

// =====================================================================
// UTILITY FUNCTIONS
// =====================================================================
function showAuthScreen() {
    authScreen.classList.remove('hidden');
    appScreen.classList.add('hidden');
}

function showAppScreen() {
    authScreen.classList.add('hidden');
    appScreen.classList.remove('hidden');
    applyTheme(currentTheme);
    updateStreak();
    loadUserData();
    setupPresence();
}

function updateStreak() {
    const lastDate = localStorage.getItem('zchat_last_login');
    const today = new Date().toDateString();
    let streak = parseInt(localStorage.getItem('zchat_streak')) || 0;

    if (lastDate !== today) {
        streak++;
        localStorage.setItem('zchat_last_login', today);
        localStorage.setItem('zchat_streak', streak);
    }
    streakCounter.innerHTML = `🔥 ${streak}`;
}

function generateChatId(user1, user2) {
    return [user1, user2].sort().join('_');
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showNotification(message, type = 'info') {
    // Simple notification system
    console.log(`[${type.toUpperCase()}] ${message}`);
    // Toast style notification
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.className = 'glass-card p-2 rounded-md text-sm fixed bottom-6 right-6 z-50 text-cyan-100 border border-cyan-500/30 shadow-lg animate-fade-in';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2800);
}

function applyTheme(theme) {
    currentTheme = theme;
    localStorage.setItem('zchat_theme', theme);

    const root = document.documentElement;
    if (theme === 'neon') {
        root.style.setProperty('--glass-bg', 'rgba(10, 10, 10, 0.78)');
        root.style.setProperty('--glass-border', 'rgba(0, 255, 255, 0.25)');
    } else if (theme === 'purple') {
        root.style.setProperty('--glass-bg', 'rgba(20, 10, 25, 0.78)');
        root.style.setProperty('--glass-border', 'rgba(139, 92, 246, 0.35)');
    } else if (theme === 'gaming') {
        root.style.setProperty('--glass-bg', 'rgba(5, 10, 15, 0.82)');
        root.style.setProperty('--glass-border', 'rgba(0, 200, 255, 0.4)');
    }
}

// =====================================================================
// AUTHENTICATION
// =====================================================================
onAuthStateChanged(auth, async (user) => {
    if (user && currentUsername) {
        isOnline = true;
        showAppScreen();
    } else {
        isOnline = false;
        showAuthScreen();
    }
});

loginBtn.addEventListener('click', async () => {
    const name = usernameInput.value.trim();

    if (name.length < 3 || name.length > 20 || !/^[a-zA-Z0-9_-]+$/.test(name)) {
        usernameInput.classList.add('border-red-500');
        showNotification('Invalid username', 'error');
        return;
    }

    usernameInput.classList.remove('border-red-500');
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<div class="animate-spin rounded-full h-5 w-5 border-b-2 border-cyan-400"></div>';

    try {
        currentUsername = name;
        localStorage.setItem('zchat_username', name);
        await signInAnonymously(auth);
    } catch (error) {
        console.error("Auth Error:", error);
        showNotification("Authentication failed", 'error');
        loginBtn.disabled = false;
        loginBtn.textContent = 'Enter Z Chat';
    }
});

googleLoginBtn.addEventListener('click', async () => {
    const provider = new GoogleAuthProvider();
    googleLoginBtn.disabled = true;
    googleLoginBtn.innerHTML = '<div class="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>';

    try {
        const result = await signInWithPopup(auth, provider);
        const user = result.user;

        if (user?.displayName) {
            currentUsername = user.displayName.replace(/\s+/g, '_').toLowerCase();
        } else if (user?.email) {
            currentUsername = user.email.split('@')[0];
        } else {
            currentUsername = `google_${user.uid.substring(0, 8)}`;
        }

        localStorage.setItem('zchat_username', currentUsername);
        showAppScreen();
    } catch (error) {
        console.error('Google auth failed:', error);
        showNotification('Google sign-in failed', 'error');
        googleLoginBtn.disabled = false;
        googleLoginBtn.innerHTML = 'Continue with Google <div class="w-2 h-2 bg-cyan-400 rounded-full animate-ping group-hover:animate-pulse"></div>';
    }
});

// =====================================================================
// PRESENCE SYSTEM
// =====================================================================
function setupPresence() {
    if (!currentUsername) return;

    const userStatusRef = ref(db, `users/${currentUsername}`);
    const connectionsRef = ref(db, `users/${currentUsername}/connections`);
    const lastOnlineRef = ref(db, `users/${currentUsername}/lastOnline`);

    // Set user as online
    set(userStatusRef, {
        username: currentUsername,
        status: 'online',
        lastOnline: serverTimestamp()
    });

    // Track connections
    const connectedRef = ref(db, '.info/connected');
    onValue(connectedRef, (snap) => {
        if (snap.val() === true) {
            const con = push(connectionsRef);
            onDisconnect(con).remove();
            set(con, true);
            onDisconnect(lastOnlineRef).set(serverTimestamp());
        }
    });
}

// =====================================================================
// USER DATA MANAGEMENT
// =====================================================================
function loadUserData() {
    if (!currentUsername) return;

    displayUsername.textContent = currentUsername;

    // Load friends
    const friendsRef = ref(db, `friends/${currentUsername}`);
    onValue(friendsRef, (snapshot) => {
        friendsList = [];
        snapshot.forEach((child) => {
            friendsList.push(child.key);
        });
        updateFriendsList();
        updateChatsList();
    });

    // Load groups
    const groupsRef = ref(db, `userGroups/${currentUsername}`);
    onValue(groupsRef, (snapshot) => {
        groupsList = [];
        snapshot.forEach((child) => {
            groupsList.push({
                id: child.key,
                ...child.val()
            });
        });
        updateGroupsList();
        updateChatsList();
    });
}

// =====================================================================
// SIDEBAR MANAGEMENT
// =====================================================================
mobileMenuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('-translate-x-full');
});

tabChats.addEventListener('click', () => {
    setActiveTab('chats');
});

tabGroups.addEventListener('click', () => {
    setActiveTab('groups');
});

tabFriends.addEventListener('click', () => {
    setActiveTab('friends');
});

function setActiveTab(tab) {
    // Reset all tabs
    [tabChats, tabGroups, tabFriends].forEach(t => {
        t.classList.remove('text-cyan-400', 'border-cyan-500');
        t.classList.add('text-cyan-400/70', 'border-transparent');
    });

    // Hide all lists
    chatsListEl.classList.add('hidden');
    groupsListEl.classList.add('hidden');
    friendsListEl.classList.add('hidden');

    // Set active tab
    if (tab === 'chats') {
        tabChats.classList.add('text-cyan-400', 'border-cyan-500');
        tabChats.classList.remove('text-cyan-400/70', 'border-transparent');
        chatsListEl.classList.remove('hidden');
    } else if (tab === 'groups') {
        tabGroups.classList.add('text-cyan-400', 'border-cyan-500');
        tabGroups.classList.remove('text-cyan-400/70', 'border-transparent');
        groupsListEl.classList.remove('hidden');
    } else if (tab === 'friends') {
        tabFriends.classList.add('text-cyan-400', 'border-cyan-500');
        tabFriends.classList.remove('text-cyan-400/70', 'border-transparent');
        friendsListEl.classList.remove('hidden');
    }
}

searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    filterLists(query);
});

function filterLists(query) {
    // Filter friends
    const friendItems = friendsListEl.querySelectorAll('.friend-item');
    friendItems.forEach(item => {
        const name = item.textContent.toLowerCase();
        item.style.display = name.includes(query) ? 'block' : 'none';
    });

    // Filter groups
    const groupItems = groupsListEl.querySelectorAll('.group-item');
    groupItems.forEach(item => {
        const name = item.textContent.toLowerCase();
        item.style.display = name.includes(query) ? 'block' : 'none';
    });

    // Filter chats
    const chatItems = chatsListEl.querySelectorAll('.chat-item');
    chatItems.forEach(item => {
        const name = item.textContent.toLowerCase();
        item.style.display = name.includes(query) ? 'block' : 'none';
    });
}

function updateFriendsList() {
    friendsListEl.innerHTML = '';

    if (friendsList.length === 0) {
        friendsListEl.innerHTML = '<div class="text-cyan-400/50 text-center py-8">No friends yet</div>';
        return;
    }

    friendsList.forEach(friend => {
        const friendItem = document.createElement('div');
        friendItem.className = 'friend-item glass-btn p-3 rounded-xl cursor-pointer hover:shadow-lg hover:shadow-cyan-500/30 transition-all';
        friendItem.innerHTML = `
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-cyan-500 flex items-center justify-center text-sm font-bold">
                        ${friend.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <div class="text-cyan-100 font-bold">${friend}</div>
                        <div class="text-cyan-300/70 text-sm">Online</div>
                    </div>
                </div>
                <button class="text-cyan-400/70 hover:text-cyan-300">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
                    </svg>
                </button>
            </div>
        `;

        friendItem.addEventListener('click', () => {
            openPrivateChat(friend);
        });

        friendsListEl.appendChild(friendItem);
    });
}

function updateGroupsList() {
    groupsListEl.innerHTML = '';

    if (groupsList.length === 0) {
        groupsListEl.innerHTML = '<div class="text-cyan-400/50 text-center py-8">No groups yet</div>';
        return;
    }

    groupsList.forEach(group => {
        const groupItem = document.createElement('div');
        groupItem.className = 'group-item glass-btn p-3 rounded-xl cursor-pointer hover:shadow-lg hover:shadow-purple-500/30 transition-all';
        groupItem.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center text-sm font-bold">
                    👥
                </div>
                <div>
                    <div class="text-cyan-100 font-bold">${group.name || group.id}</div>
                    <div class="text-cyan-300/70 text-sm">${group.members || 0} members</div>
                </div>
            </div>
        `;

        groupItem.addEventListener('click', () => {
            openGroupChat(group.id);
        });

        groupsListEl.appendChild(groupItem);
    });
}

function updateChatsList() {
    chatsListEl.innerHTML = '';
    chatsList = [...friendsList.map(f => ({ type: 'private', id: f, name: f })),
                  ...groupsList.map(g => ({ type: 'group', id: g.id, name: g.name || g.id }))];

    if (chatsList.length === 0) {
        chatsListEl.innerHTML = '<div class="text-cyan-400/50 text-center py-8">No chats yet</div>';
        return;
    }

    chatsList.forEach(chat => {
        const chatItem = document.createElement('div');
        chatItem.className = `chat-item glass-btn p-3 rounded-xl cursor-pointer hover:shadow-lg transition-all ${
            currentChatId === chat.id ? 'shadow-cyan-500/30 border-cyan-500/50' : 'hover:shadow-cyan-500/30'
        }`;
        chatItem.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-purple-500 flex items-center justify-center text-sm font-bold">
                    ${chat.type === 'private' ? chat.name.charAt(0).toUpperCase() : '👥'}
                </div>
                <div class="flex-1">
                    <div class="text-cyan-100 font-bold">${chat.name}</div>
                    <div class="text-cyan-300/70 text-sm">Last message...</div>
                </div>
            </div>
        `;

        chatItem.addEventListener('click', () => {
            if (chat.type === 'private') {
                openPrivateChat(chat.id);
            } else {
                openGroupChat(chat.id);
            }
        });

        chatsListEl.appendChild(chatItem);
    });
}

// =====================================================================
// CHAT MANAGEMENT
// =====================================================================
function openPrivateChat(friendUsername) {
    currentChatId = generateChatId(currentUsername, friendUsername);
    currentChatType = 'private';

    chatName.textContent = friendUsername;
    chatStatus.textContent = 'Online';
    chatAvatar.innerHTML = friendUsername.charAt(0).toUpperCase();

    // Close mobile sidebar
    sidebar.classList.add('-translate-x-full');

    loadMessages();
    setupTypingListener();
    updateActiveChat();
}

function openGroupChat(groupId) {
    currentChatId = groupId;
    currentChatType = 'group';

    const group = groupsList.find(g => g.id === groupId);
    chatName.textContent = group?.name || groupId;
    chatStatus.textContent = `${group?.members || 0} members`;
    chatAvatar.innerHTML = '👥';

    // Close mobile sidebar
    sidebar.classList.add('-translate-x-full');

    loadMessages();
    setupTypingListener();
    updateActiveChat();
}

function updateActiveChat() {
    const chatItems = chatsListEl.querySelectorAll('.chat-item');
    chatItems.forEach(item => {
        item.classList.remove('shadow-cyan-500/30', 'border-cyan-500/50');
    });

    const activeItem = Array.from(chatItems).find(item =>
        item.textContent.includes(currentChatType === 'private' ?
            currentChatId.replace(currentUsername, '').replace('_', '') :
            currentChatId
        )
    );

    if (activeItem) {
        activeItem.classList.add('shadow-cyan-500/30', 'border-cyan-500/50');
    }
}

function loadMessages() {
    if (!currentChatId) return;

    messagesContainer.innerHTML = '';
    messagesData = [];

    const messagesRef = ref(db, `messages/${currentChatId}`);
    onValue(messagesRef, (snapshot) => {
        messagesContainer.innerHTML = '';
        messagesData = [];

        snapshot.forEach((childSnapshot) => {
            const message = childSnapshot.val();
            message.id = childSnapshot.key;
            messagesData.push(message);
            renderMessage(message);
        });

        scrollToBottom();
    });
}

function renderMessage(message) {
    const isOwn = message.sender === currentUsername;
    const messageEl = document.createElement('div');
    messageEl.className = `flex ${isOwn ? 'justify-end' : 'justify-start'} mb-4 animate-message`;

    // Build message content (text or image + reply)
    let contentHtml = '';
    if (message.replyTo) {
        contentHtml += `<div class="text-xs text-cyan-400/70 mb-2 px-2 py-1 rounded-lg border border-cyan-400/20">Reply to ${message.replyTo.sender}: ${escapeHtml(message.replyTo.text || 'Image')}</div>`;
    }

    if (message.type === 'image' && message.imageUrl) {
        contentHtml += `<div class="rounded-xl overflow-hidden border border-cyan-400/20 shadow-md"><img src="${escapeHtml(message.imageUrl)}" alt="Image" class="w-full h-auto max-h-[250px] object-cover" /></div>`;
    } else {
        contentHtml += `<div class="text-cyan-100 whitespace-pre-wrap">${escapeHtml(message.text)}</div>`;
    }

    // reactions
    const reactions = message.reactions || {};
    const reactionHtml = Object.entries(reactions).length > 0
        ? `<div class="mt-2 flex flex-wrap gap-1">${Object.entries(reactions).map(([emoji, data]) => `<button onclick="toggleReaction('${message.id}', '${emoji}')" class="px-2 py-1 rounded-full text-xs ${data.users[currentUsername] ? 'bg-cyan-500/30 border border-cyan-300' : 'bg-white/10'}">${emoji} ${Object.keys(data.users).length}</button>`).join('')}</div>`
        : '';

    const actionButtons = isOwn ? `
        <div class="mt-2 flex gap-2 justify-end">
            <button onclick="startEditMessage('${message.id}')" class="text-cyan-300 text-xs hover:text-cyan-100">Edit</button>
            <button onclick="deleteMsg('${message.id}')" class="text-red-400 text-xs hover:text-red-200">Delete</button>
        </div>
    ` : '';

    messageEl.innerHTML = `
        <div class="max-w-xs lg:max-w-md">
            ${!isOwn ? `<div class="text-cyan-300/70 text-sm mb-1 px-4">${message.sender}</div>` : ''}
            <div class="message-bubble-${isOwn ? 'own' : 'other'} p-3 rounded-2xl relative">
                ${contentHtml}
                <div class="text-cyan-300/50 text-[10px] mt-2 ${isOwn ? 'text-right' : 'text-left'}">${formatTime(message.timestamp)}</div>
                ${reactionHtml}
                ${actionButtons}
            </div>
        </div>
    `;

    messagesContainer.appendChild(messageEl);
}

function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// =====================================================================
// MESSAGE SENDING
// =====================================================================
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

sendBtn.addEventListener('click', sendMessage);

async function sendMessage() {
    if (!currentChatId || !messageInput.value.trim()) return;

    const text = messageInput.value.trim();
    messageInput.value = '';

    const message = {
        text: text,
        sender: currentUsername,
        timestamp: Date.now(),
        type: 'text'
    };

    try {
        const messagesRef = ref(db, `messages/${currentChatId}`);
        await push(messagesRef, message);

        // Play send sound
        notifySound.play().catch(() => {});

        // Update typing indicator
        stopTyping();
    } catch (error) {
        console.error('Failed to send message:', error);
        showNotification('Failed to send message', 'error');
    }
}

window.deleteMsg = async (messageId) => {
    if (!currentChatId || !messageId) return;
    if (!confirm('Delete this message permanently?')) return;

    try {
        await remove(ref(db, `messages/${currentChatId}/${messageId}`));
        showNotification('Message deleted', 'success');
    } catch (err) {
        console.error('Delete failed', err);
        showNotification('Failed to delete message', 'error');
    }
};

let editingMessageId = null;
function startEditMessage(messageId) {
    const msg = messagesData.find(m => m.id === messageId);
    if (!msg || msg.sender !== currentUsername) return;
    editingMessageId = messageId;
    messageInput.value = msg.text;
    messageInput.focus();
    sendBtn.innerHTML = '<svg class="w-6 h-6 rotate-45 transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>';
}

async function saveEditMessage() {
    if (!editingMessageId || !currentChatId) return;
    const text = messageInput.value.trim();
    if (!text) return;

    try {
        await update(ref(db, `messages/${currentChatId}/${editingMessageId}`), { text });
        editingMessageId = null;
        messageInput.value = '';
        sendBtn.innerHTML = '<svg class="w-6 h-6 group-hover:rotate-12 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>';
        showNotification('Message edited', 'success');
    } catch (error) {
        console.error('Edit failed', error);
        showNotification('Failed to edit message', 'error');
    }
}

function stopEditing() {
    editingMessageId = null;
    messageInput.value = '';
    sendBtn.innerHTML = '<svg class="w-6 h-6 group-hover:rotate-12 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>';
}

function setupSendButton() {
    sendBtn.removeEventListener('click', sendMessage);
    sendBtn.removeEventListener('click', saveEditMessage);
    sendBtn.addEventListener('click', () => {
        if (editingMessageId) {
            saveEditMessage();
        } else {
            sendMessage();
        }
    });
}

setupSendButton();

// =====================================================================
// TYPING INDICATOR
// =====================================================================
messageInput.addEventListener('input', () => {
    if (currentChatId) {
        startTyping();
    }
});

function startTyping() {
    if (!currentChatId) return;

    const typingRef = ref(db, `typing/${currentChatId}/${currentUsername}`);
    set(typingRef, true);

    clearTimeout(typingTimeouts[currentChatId]);
    typingTimeouts[currentChatId] = setTimeout(stopTyping, 3000);
}

function stopTyping() {
    if (!currentChatId) return;

    const typingRef = ref(db, `typing/${currentChatId}/${currentUsername}`);
    remove(typingRef);
}

// Listen for typing indicators
function setupTypingListener() {
    if (!currentChatId) return;

    const typingRef = ref(db, `typing/${currentChatId}`);
    onValue(typingRef, (snapshot) => {
        const typingUsers = [];
        snapshot.forEach((child) => {
            if (child.key !== currentUsername) {
                typingUsers.push(child.key);
            }
        });

        if (typingUsers.length > 0) {
            typingIndicator.innerHTML = `
                <div class="flex items-center gap-2">
                    <div class="flex space-x-1">
                        <div class="w-2 h-2 bg-cyan-400 rounded-full animate-bounce"></div>
                        <div class="w-2 h-2 bg-cyan-400 rounded-full animate-bounce delay-100"></div>
                        <div class="w-2 h-2 bg-cyan-400 rounded-full animate-bounce delay-200"></div>
                    </div>
                    <span>${typingUsers.join(', ')} ${typingUsers.length === 1 ? 'is' : 'are'} typing...</span>
                </div>
            `;
            typingIndicator.classList.remove('hidden');
        } else {
            typingIndicator.classList.add('hidden');
        }
    });
}

// =====================================================================
// EMOJI PICKER
// =====================================================================
emojiBtn.addEventListener('click', () => {
    emojiPicker.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
    if (!emojiBtn.contains(e.target) && !emojiPicker.contains(e.target)) {
        emojiPicker.classList.add('hidden');
    }
});

document.querySelectorAll('.emoji-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        messageInput.value += btn.textContent;
        emojiPicker.classList.add('hidden');
        messageInput.focus();
    });
});

// =====================================================================
// STATUS MANAGEMENT
// =====================================================================
statusBtn.addEventListener('click', () => {
    statusModal.classList.remove('hidden');
});

closeStatusModal.addEventListener('click', () => {
    statusModal.classList.add('hidden');
});

saveStatusBtn.addEventListener('click', async () => {
    const status = statusInput.value.trim();
    if (!currentUsername) return;

    try {
        const statusRef = ref(db, `userStatus/${currentUsername}`);
        await set(statusRef, {
            status: status,
            timestamp: serverTimestamp()
        });

        statusBtn.textContent = status || 'Set status...';
        statusModal.classList.add('hidden');
        showNotification('Status updated!', 'success');
    } catch (error) {
        console.error('Failed to update status:', error);
        showNotification('Failed to update status', 'error');
    }
});

quickStatusBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        statusInput.value = btn.dataset.status;
    });
});

// =====================================================================
// Z-SCANNER
// =====================================================================
zScannerBtn.addEventListener('click', () => {
    scannerModal.classList.remove('hidden');
    runZScanner();
});

closeScannerModal.addEventListener('click', () => {
    scannerModal.classList.add('hidden');
});

function runZScanner() {
    if (messagesData.length === 0) {
        document.getElementById('scanner-active-friend').textContent = 'No data';
        document.getElementById('scanner-summary').textContent = 'No messages to analyze';
        document.getElementById('scanner-highlights').innerHTML = 'No highlights found';
        return;
    }

    // Find most active friend
    const userCounts = {};
    messagesData.forEach(msg => {
        if (msg.sender !== currentUsername) {
            userCounts[msg.sender] = (userCounts[msg.sender] || 0) + 1;
        }
    });

    const mostActive = Object.entries(userCounts).sort((a, b) => b[1] - a[1])[0];
    document.getElementById('scanner-active-friend').textContent = mostActive ?
        `${mostActive[0]} (${mostActive[1]} messages)` : 'No friends found';

    // Generate summary
    const recentMessages = messagesData.slice(-10);
    const summary = recentMessages.map(m => m.text).join(' ').substring(0, 100) + '...';
    document.getElementById('scanner-summary').textContent = summary || 'No recent activity';

    // Find highlights
    const highlights = [];
    const keywords = ['urgent', 'exam', 'important', 'help', 'emergency'];

    messagesData.forEach(msg => {
        const lowerText = msg.text.toLowerCase();
        if (keywords.some(word => lowerText.includes(word))) {
            highlights.push({
                sender: msg.sender,
                text: msg.text,
                time: formatTime(msg.timestamp)
            });
        }
    });

    const highlightsEl = document.getElementById('scanner-highlights');
    if (highlights.length > 0) {
        highlightsEl.innerHTML = highlights.map(h =>
            `<div class="bg-red-500/10 border border-red-500/20 rounded p-2 mb-2">
                <div class="text-red-400 font-bold text-sm">${h.sender} - ${h.time}</div>
                <div class="text-cyan-300/70 text-sm">${h.text}</div>
            </div>`
        ).join('');
    } else {
        highlightsEl.innerHTML = '<div class="text-cyan-400/50">No urgent messages found</div>';
    }
}

// =====================================================================
// GROUP CREATION
// =====================================================================
createGroupBtn.addEventListener('click', () => {
    const groupName = prompt('Enter group name:');
    if (!groupName?.trim()) return;

    createNewGroup(groupName.trim());
});

async function createNewGroup(name) {
    if (!currentUsername) return;

    try {
        const groupId = `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const groupRef = ref(db, `groups/${groupId}`);
        const userGroupRef = ref(db, `userGroups/${currentUsername}/${groupId}`);

        await set(groupRef, {
            id: groupId,
            name: name,
            creator: currentUsername,
            createdAt: serverTimestamp(),
            members: { [currentUsername]: true }
        });

        await set(userGroupRef, {
            name: name,
            joinedAt: serverTimestamp()
        });

        showNotification('Group created successfully!', 'success');
    } catch (error) {
        console.error('Failed to create group:', error);
        showNotification('Failed to create group', 'error');
    }
}

// =====================================================================
// INITIALIZATION
// =====================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Initialize tabs
    setActiveTab('chats');

    // Load initial data if user is logged in
    if (currentUsername) {
        // Try to sign in anonymously
        signInAnonymously(auth).catch(() => {
            // If anonymous sign-in fails, show auth screen
            showAuthScreen();
        });
    }
});

// Export for debugging
window.zChat = {
    currentUsername,
    currentChatId,
    currentChatType,
    friendsList,
    groupsList
};