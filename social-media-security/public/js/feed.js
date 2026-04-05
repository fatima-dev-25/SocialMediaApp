// Profile photo upload

// Open file dialog when clicking avatar or icon
document.querySelector('.avatar-upload-label')?.addEventListener('click', function(e) {
  if (e.target.classList.contains('sidebar-avatar') || e.target.classList.contains('photo-icon-overlay')) {
    document.getElementById('profile-photo-input').click();
    e.preventDefault();
  }
});

document.getElementById('profile-photo-form')?.addEventListener('submit', async function(e) {
  e.preventDefault();
  const input = document.getElementById('profile-photo-input');
  if (!input.files[0]) return showToast('No file selected', 'error');
  const formData = new FormData();
  formData.append('photo', input.files[0]);
  try {
    const res = await fetch('/api/user/profile-photo', {
      method: 'POST',
      credentials: 'include',
      body: formData
    });
    if (res.status === 200) {
      showToast('Profile photo updated!', 'success');
      input.value = '';
      loadUserInfo();
    } else {
      showToast('Failed to upload photo', 'error');
    }
  } catch {
    showToast('Server error', 'error');
  }
});

// User info for navbar/sidebar
async function loadUserInfo() {
  const res = await fetch('/api/user/profile', { credentials: 'include' });
  if (res.status !== 200) return;
  const user = await res.json();
  window.userId = user.id;
  document.getElementById('navbar-username').innerText = user.username;
  document.getElementById('sidebar-username').innerText = user.username;
  document.getElementById('sidebar-bio').innerText = user.bio || '';
  if (user.profile_photo) {
    document.getElementById('navbar-avatar').style.background = '';
    document.getElementById('navbar-avatar').style.backgroundImage = `url('${user.profile_photo}')`;
    document.getElementById('navbar-avatar').style.backgroundSize = 'cover';
    document.getElementById('sidebar-avatar').style.background = '';
    document.getElementById('sidebar-avatar').style.backgroundImage = `url('${user.profile_photo}')`;
    document.getElementById('sidebar-avatar').style.backgroundSize = 'cover';
  } else {
    document.getElementById('navbar-avatar').style.background = user.avatar_color;
    document.getElementById('navbar-avatar').style.backgroundImage = '';
    document.getElementById('sidebar-avatar').style.background = user.avatar_color;
    document.getElementById('sidebar-avatar').style.backgroundImage = '';
  }
}
loadUserInfo();
document.addEventListener('DOMContentLoaded', () => {
  if (typeof checkAuth === 'function') checkAuth();
  loadPosts();
});
function avatarHtml(profilePhoto, avatarColor, size = 48) {
  if (profilePhoto) {
    return `<span class="avatar" style="width:${size}px;height:${size}px;background-image:url('${profilePhoto}');background-size:cover;background-position:center;background-color:transparent;"></span>`;
  }
  return `<span class="avatar" style="width:${size}px;height:${size}px;background:${avatarColor};"></span>`;
}
async function loadPosts() {
  const feed = document.getElementById('feed-list');
  if (!feed) return;
  feed.innerHTML = '<div class="spinner"></div>';
  try {
    const res = await fetch('/api/posts', { credentials: 'include' });
    const posts = await res.json();
    feed.innerHTML = '';
    for (let post of posts) {
      const postDiv = document.createElement('div');
      postDiv.className = 'glass-card post-card fade-in';
      let imageHtml = '';
      if (post.image_url) {
        imageHtml = `<img src="${post.image_url}" alt="Post Image" style="max-width:100%;margin:0.7rem 0;border-radius:8px;">`;
      }
      postDiv.innerHTML = `
        <div class="post-header">
          ${avatarHtml(post.profile_photo, post.avatar_color)}
          <span class="post-username">${post.username}</span>
          <span class="post-time">${formatTime(post.created_at)}</span>
          ${post.user_id == window.userId ? `<button onclick="deletePost(${post.id})" class="neon-btn small danger">Delete</button>` : ''}
        </div>
        <div class="post-content">${post.content}</div> <!-- [VULNERABILITY: XSS] -->
        ${imageHtml}
        <div class="post-actions">
          <button onclick="toggleComments(${post.id})" class="neon-btn small">Comments</button>
        </div>
        <div class="comments-section" id="comments-${post.id}" style="display:none;"></div>
      `;
      feed.appendChild(postDiv);
    }
  } catch (err) {
    feed.innerHTML = '<div class="toast error">Failed to load posts</div>';
  }
}

async function createPost(e) {
  e.preventDefault();
  const textarea = document.getElementById('post-content');
  const content = textarea.value.trim();
  const imageInput = document.getElementById('post-image');
  if (!content) return showToast('Post cannot be empty', 'error');
  const formData = new FormData();
  formData.append('content', content);
  if (imageInput && imageInput.files[0]) {
    formData.append('image', imageInput.files[0]);
  }
  try {
    const res = await fetch('/api/posts', {
      method: 'POST',
      credentials: 'include',
      body: formData
    });
    if (res.status === 200) {
      textarea.value = '';
      if (imageInput) imageInput.value = '';
      loadPosts();
      showToast('Post created!', 'success');
    } else {
      showToast('Failed to post', 'error');
    }
  } catch {
    showToast('Server error', 'error');
  }
}

async function deletePost(id) {
  if (!confirm('Delete this post?')) return;
  try {
    const res = await fetch(`/api/posts/${id}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    if (res.status === 200) {
      loadPosts();
      showToast('Post deleted', 'success');
    } else {
      showToast('Delete failed', 'error');
    }
  } catch {
    showToast('Server error', 'error');
  }
}

function toggleComments(postId) {
  const section = document.getElementById(`comments-${postId}`);
  if (!section) return;
  if (section.style.display === 'none') {
    loadComments(postId);
    section.style.display = 'block';
  } else {
    section.style.display = 'none';
  }
}

async function loadComments(postId) {
  const section = document.getElementById(`comments-${postId}`);
  if (!section) return;
  section.innerHTML = '<div class="spinner"></div>';
  try {
    const res = await fetch(`/api/comments/${postId}`, { credentials: 'include' });
    const comments = await res.json();

    const commentListHtml = comments.map(c => {
      const avatar = avatarHtml(c.profile_photo, c.avatar_color, 36);
      return `
        <div class="comment">
          ${avatar}
          <span class="comment-username">${c.username}</span>
          <span class="comment-time">${formatTime(c.created_at)}</span>
          <div class="comment-content">${c.content}</div>
        </div>
      `;
    }).join('');

    section.innerHTML = `
      <div class="comment-list">${commentListHtml}</div>
      <form onsubmit="addComment(event,${postId})">
        <input type="text" id="comment-input-${postId}" placeholder="Add a comment..." required />
        <button class="neon-btn small" type="submit">Comment</button>
      </form>
    `;
  } catch {
    section.innerHTML = '<div class="toast error">Failed to load comments</div>';
  }
}
async function addComment(e, postId) {
  e.preventDefault();
  const input = document.getElementById(`comment-input-${postId}`);
  const content = input.value.trim();
  if (!content) return;
  try {
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ postId, content })
    });
    if (res.status === 200) {
      input.value = '';
      loadComments(postId);
      showToast('Comment added!', 'success');
    } else {
      showToast('Failed to comment', 'error');
    }
  } catch {
    showToast('Server error', 'error');
  }
}
