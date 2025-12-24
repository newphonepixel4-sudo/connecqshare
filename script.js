// Firebase Configuration
const firebaseConfig = {
   apiKey: "AIzaSyBbUPpvOMzjRYZus7lVHkdI02O7T47f57Y",
    authDomain: "vidzspot-app.firebaseapp.com",
    databaseURL: "https://vidzspot-app-default-rtdb.firebaseio.com",
    projectId: "vidzspot-app",
    storageBucket: "vidzspot-app.firebasestorage.app",
    messagingSenderId: "752015487247",
    appId: "1:752015487247:web:f53c4ade2c244528a9ce7a",
    measurementId: "G-C41Z9Y35GF"

};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const database = firebase.database();

// DOM Elements
const loadingScreen = document.getElementById('loadingScreen');
const mainContainer = document.getElementById('mainContainer');
const videoPlayer = document.getElementById('videoPlayer');
const profilePic = document.getElementById('profilePic');
const username = document.getElementById('username');
const uploadTime = document.getElementById('uploadTime');
const caption = document.getElementById('caption');
const likesCount = document.getElementById('likesCount');
const commentsCount = document.getElementById('commentsCount');
const sharesCount = document.getElementById('sharesCount');
const previewCommentsCount = document.getElementById('previewCommentsCount');
const commentsList = document.getElementById('commentsList');
const likeBtn = document.getElementById('likeBtn');
const followBtn = document.getElementById('followBtn');
const shareActionBtn = document.getElementById('shareActionBtn');
const shareHeaderBtn = document.getElementById('shareHeaderBtn');
const shareOptions = document.getElementById('shareOptions');
const playPauseBtn = document.getElementById('playPauseBtn');
const toast = document.getElementById('toast');

// Get URL Parameters
const urlParams = new URLSearchParams(window.location.search);
const videoId = urlParams.get('videoId');
const videoUrl = urlParams.get('videoUrl');
const userId = urlParams.get('userId');
const initialUsername = urlParams.get('username');
const initialCaption = urlParams.get('caption');
const initialTimestamp = urlParams.get('timestamp');
const thumbnail = urlParams.get('thumbnail');
const profilePicUrl = urlParams.get('profilePic');
const initialLikes = urlParams.get('likes') || 0;
const initialComments = urlParams.get('comments') || 0;

// State
let currentVideo = null;
let isLiked = false;
let isFollowing = false;
let comments = [];
let relatedVideos = [];

// Initialize App
async function initApp() {
    try {
        // If we have videoId, fetch complete data from Firebase
        if (videoId) {
            await fetchVideoData();
        } else {
            // Use URL parameters if available
            displayVideoFromParams();
        }
        
        // Show main content
        setTimeout(() => {
            loadingScreen.style.display = 'none';
            mainContainer.style.display = 'block';
            initializeEventListeners();
        }, 1000);
        
    } catch (error) {
        console.error('Error initializing app:', error);
        showToast('Failed to load video');
    }
}

// Fetch complete video data from Firebase
async function fetchVideoData() {
    try {
        // Fetch video data
        const videoSnapshot = await database.ref(`ConnecQVideos/${videoId}`).once('value');
        currentVideo = videoSnapshot.val();
        
        if (!currentVideo) {
            throw new Error('Video not found');
        }
        
        // Fetch user data
        const userSnapshot = await database.ref(`ConnecQUsers/${currentVideo.userId}`).once('value');
        const userData = userSnapshot.val();
        
        // Fetch likes count
        const likesSnapshot = await database.ref(`ConnecQLikes/${videoId}`).once('value');
        const likesData = likesSnapshot.val();
        const totalLikes = likesData ? Object.keys(likesData).length : 0;
        
        // Fetch comments count and data
        const commentsSnapshot = await database.ref(`Comments/${videoId}`).once('value');
        const commentsData = commentsSnapshot.val();
        const totalComments = commentsData ? Object.keys(commentsData).length : 0;
        
        // Parse comments
        if (commentsData) {
            comments = Object.entries(commentsData).map(([commentId, comment]) => ({
                id: commentId,
                ...comment
            }));
            
            // Sort by timestamp
            comments.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        }
        
        // Update UI with fetched data
        updateVideoUI({
            ...currentVideo,
            username: userData?.username || initialUsername || 'Unknown',
            profilePic: userData?.profileImage || profilePicUrl || '',
            totalLikes,
            totalComments,
            timestamp: currentVideo.timestamp || initialTimestamp || 'Just now'
        });
        
        // Load comments preview
        loadCommentsPreview();
        
        // Load related videos
        loadRelatedVideos(currentVideo.userId);
        
    } catch (error) {
        console.error('Error fetching video data:', error);
        // Fallback to URL parameters
        displayVideoFromParams();
    }
}

// Display video from URL parameters
function displayVideoFromParams() {
    currentVideo = {
        videoUrl: decodeURIComponent(videoUrl || ''),
        userId: userId || '',
        caption: decodeURIComponent(initialCaption || ''),
        timestamp: initialTimestamp || 'Just now'
    };
    
    updateVideoUI({
        ...currentVideo,
        username: decodeURIComponent(initialUsername || 'Unknown'),
        profilePic: decodeURIComponent(profilePicUrl || ''),
        totalLikes: parseInt(initialLikes),
        totalComments: parseInt(initialComments)
    });
}

// Update video UI
function updateVideoUI(videoData) {
    // Set video player
    if (videoData.videoUrl) {
        videoPlayer.src = videoData.videoUrl;
        videoPlayer.poster = thumbnail ? decodeURIComponent(thumbnail) : '';
    }
    
    // Set uploader info
    username.textContent = `@${videoData.username}`;
    document.title = `${videoData.username}'s Video | ConnecQ`;
    
    // Set profile picture
    if (videoData.profilePic) {
        profilePic.src = videoData.profilePic;
    }
    
    // Set caption
    caption.textContent = videoData.caption || 'No caption';
    
    // Set time
    uploadTime.textContent = formatTime(videoData.timestamp);
    
    // Set stats
    likesCount.textContent = formatNumber(videoData.totalLikes);
    commentsCount.textContent = formatNumber(videoData.totalComments);
    previewCommentsCount.textContent = formatNumber(videoData.totalComments);
    
    // Set share count (simulated)
    sharesCount.textContent = formatNumber(Math.floor(videoData.totalLikes * 0.3));
}

// Format timestamp
function formatTime(timestamp) {
    if (!timestamp) return 'Just now';
    
    // Try to parse different timestamp formats
    const date = new Date(timestamp);
    
    if (isNaN(date.getTime())) {
        // If it's already a string, return as is
        return timestamp;
    }
    
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
}

// Format large numbers
function formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

// Load comments preview
function loadCommentsPreview() {
    commentsList.innerHTML = '';
    
    // Show first 3 comments
    const previewComments = comments.slice(0, 3);
    
    if (previewComments.length === 0) {
        commentsList.innerHTML = '<p class="no-comments">No comments yet. Be the first to comment!</p>';
        return;
    }
    
    previewComments.forEach(comment => {
        const commentElement = document.createElement('div');
        commentElement.className = 'comment-item';
        
        // Fetch commenter info
        fetchCommenterInfo(comment.uid).then(userInfo => {
            commentElement.innerHTML = `
                <div class="comment-avatar">
                    <img src="${userInfo.profilePic || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + comment.uid}" 
                         alt="${userInfo.username}" onerror="this.src='https://api.dicebear.com/7.x/avataaars/svg?seed=user'">
                </div>
                <div class="comment-content">
                    <div class="comment-author">@${userInfo.username}</div>
                    <p class="comment-text">${comment.text || ''}</p>
                    <div class="comment-time">${formatTime(comment.timestamp)}</div>
                </div>
            `;
        });
        
        commentsList.appendChild(commentElement);
    });
}

// Fetch commenter info
async function fetchCommenterInfo(uid) {
    try {
        const snapshot = await database.ref(`ConnecQUsers/${uid}`).once('value');
        const userData = snapshot.val();
        
        return {
            username: userData?.username || 'User',
            profilePic: userData?.profileImage || ''
        };
    } catch (error) {
        return { username: 'User', profilePic: '' };
    }
}

// Load related videos
async function loadRelatedVideos(userId) {
    try {
        const videosSnapshot = await database.ref('ConnecQVideos').orderByChild('userId').equalTo(userId).limitToLast(6).once('value');
        const videosData = videosSnapshot.val();
        
        if (!videosData) return;
        
        relatedVideos = Object.entries(videosData)
            .filter(([id, video]) => id !== videoId)
            .slice(0, 6)
            .map(([id, video]) => ({ id, ...video }));
        
        displayRelatedVideos();
    } catch (error) {
        console.error('Error loading related videos:', error);
    }
}

// Display related videos
async function displayRelatedVideos() {
    const videosGrid = document.getElementById('videosGrid');
    videosGrid.innerHTML = '';
    
    for (const video of relatedVideos) {
        // Fetch user info for each video
        const userSnapshot = await database.ref(`ConnecQUsers/${video.userId}`).once('value');
        const userData = userSnapshot.val();
        
        const videoElement = document.createElement('div');
        videoElement.className = 'video-card';
        videoElement.innerHTML = `
            <div class="video-thumbnail">
                <img src="${video.albumImage || video.videoUrl || 'https://via.placeholder.com/300x500'}" 
                     alt="${video.caption || 'Video'}" onerror="this.src='https://via.placeholder.com/300x500'">
                <div class="video-play-overlay">
                    <i class="fas fa-play"></i>
                </div>
            </div>
            <div class="video-card-info">
                <div class="video-card-avatar">
                    <img src="${userData?.profileImage || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + video.userId}" 
                         alt="${userData?.username || 'User'}" onerror="this.src='https://api.dicebear.com/7.x/avataaars/svg?seed=user'">
                    <span class="video-card-username">@${userData?.username || 'User'}</span>
                </div>
                <p class="video-card-caption">${video.caption || 'No caption'}</p>
                <div class="video-card-stats">
                    <span><i class="fas fa-heart"></i> ${Math.floor(Math.random() * 1000)}</span>
                    <span><i class="fas fa-comment"></i> ${Math.floor(Math.random() * 100)}</span>
                </div>
            </div>
        `;
        
        videoElement.addEventListener('click', () => {
            window.location.href = `${window.location.pathname}?videoId=${video.id}`;
        });
        
        videosGrid.appendChild(videoElement);
    }
}

// Initialize event listeners
function initializeEventListeners() {
    // Like button
    likeBtn.addEventListener('click', () => {
        isLiked = !isLiked;
        const likeIcon = likeBtn.querySelector('.action-icon i');
        const currentLikes = parseInt(likesCount.textContent.replace(/[^0-9]/g, ''));
        
        if (isLiked) {
            likeBtn.classList.add('liked');
            likeIcon.classList.remove('far');
            likeIcon.classList.add('fas');
            likesCount.textContent = formatNumber(currentLikes + 1);
            showToast('Liked! ❤️');
        } else {
            likeBtn.classList.remove('liked');
            likeIcon.classList.remove('fas');
            likeIcon.classList.add('far');
            likesCount.textContent = formatNumber(currentLikes - 1);
        }
    });
    
    // Follow button
    followBtn.addEventListener('click', () => {
        isFollowing = !isFollowing;
        const followIcon = followBtn.querySelector('i');
        
        if (isFollowing) {
            followBtn.innerHTML = '<i class="fas fa-check"></i> Following';
            followBtn.classList.add('following');
            showToast(`Following @${username.textContent.substring(1)}`);
        } else {
            followBtn.innerHTML = '<i class="fas fa-plus"></i> Follow';
            followBtn.classList.remove('following');
        }
    });
    
    // Share buttons
    [shareActionBtn, shareHeaderBtn].forEach(btn => {
        btn.addEventListener('click', () => {
            shareOptions.style.display = shareOptions.style.display === 'none' ? 'block' : 'none';
        });
    });
    
    // Share platform buttons
    document.querySelectorAll('.platform-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const platform = btn.getAttribute('data-platform');
            shareVideo(platform);
        });
    });
    
    // Video play/pause
    playPauseBtn.addEventListener('click', () => {
        if (videoPlayer.paused) {
            videoPlayer.play();
            playPauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
        } else {
            videoPlayer.pause();
            playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
        }
    });
    
    videoPlayer.addEventListener('play', () => {
        playPauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
    });
    
    videoPlayer.addEventListener('pause', () => {
        playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    });
    
    // View all comments
    document.getElementById('viewAllComments').addEventListener('click', () => {
        showToast('Full comments feature coming soon!');
    });
    
    // Comment button
    document.getElementById('commentBtn').addEventListener('click', () => {
        showToast('Comments feature coming soon!');
    });
    
    // Save button
    document.getElementById('saveBtn').addEventListener('click', () => {
        showToast('Video saved to your collection!');
    });
    
    // Download app buttons
    document.querySelectorAll('.store-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            showToast('Redirecting to app store...');
        });
    });
}

// Share video
function shareVideo(platform) {
    const shareUrl = window.location.href;
    const shareText = `Check out this video by @${username.textContent.substring(1)} on ConnecQ!`;
    
    let shareWindowUrl = '';
    
    switch(platform) {
        case 'whatsapp':
            shareWindowUrl = `https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`;
            break;
        case 'instagram':
            shareWindowUrl = `https://www.instagram.com/?url=${encodeURIComponent(shareUrl)}`;
            break;
        case 'twitter':
            shareWindowUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
            break;
        case 'copy':
            navigator.clipboard.writeText(shareUrl)
                .then(() => showToast('Link copied to clipboard! 📋'))
                .catch(() => showToast('Failed to copy link'));
            return;
    }
    
    if (shareWindowUrl) {
        window.open(shareWindowUrl, '_blank', 'width=600,height=400');
        showToast('Opening share window...');
    }
}

// Show toast notification
function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);

// Service Worker for PWA capabilities
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(error => {
            console.log('ServiceWorker registration failed:', error);
        });
    });
}