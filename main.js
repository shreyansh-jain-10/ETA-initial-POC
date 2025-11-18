const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

let mainWindow;
const INSTAGRAM_BASE_URL = 'https://www.instagram.com';
const INSTAGRAM_DM_URL = (username) => `${INSTAGRAM_BASE_URL}/direct/t/${username}/`;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
    show: false
  });

  // Load the React app
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, 'build', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const MESSAGE_INPUT_SELECTORS = [
  'textarea[placeholder*="Message"]',
  'textarea[aria-label*="Message"]',
  'textarea[placeholder*="message"]',
  'textarea[aria-label*="message"]',
  'div[contenteditable="true"][role="textbox"]',
  'div[contenteditable="true"][aria-label*="Message"]',
  'div[contenteditable="true"]',
  'div[role="textbox"]',
  'textarea'
];

async function fillMessageInComposer(webContents, message) {
  try {
    const focusResult = await webContents.executeJavaScript(`
      (function() {
        const selectors = ${JSON.stringify(MESSAGE_INPUT_SELECTORS)};
        const markerAttr = 'data-dm-autofill';
        for (const selector of selectors) {
          const element = document.querySelector(selector);
          if (!element || element.disabled || element.offsetParent === null) {
            continue;
          }

          const parentForm = element.closest('form');
          if (!parentForm && element.tagName !== 'DIV') {
            continue;
          }

          // Tag this element so we can refocus it later
          element.setAttribute(markerAttr, 'true');
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          element.focus();
          element.dispatchEvent(new Event('focus', { bubbles: true }));

          return {
            found: true,
            isTextarea: element.tagName === 'TEXTAREA',
            selector,
            markerAttr
          };
        }
        return { found: false };
      })();
    `, true);

    if (!focusResult || !focusResult.found) {
      return { status: 'not-found' };
    }

    const ensureFocus = async () => {
      return webContents.executeJavaScript(`
        (function() {
          const target = document.querySelector('[data-dm-autofill="true"]');
          if (!target || target.disabled || target.offsetParent === null) {
            return { success: false };
          }
          target.focus();
          target.dispatchEvent(new Event('focus', { bubbles: true }));
          return { success: true, tagName: target.tagName };
        })();
      `, true);
    };

    const selectAllModifiers = process.platform === 'darwin' ? ['meta'] : ['control'];

    const initialFocus = await ensureFocus();
    if (!initialFocus || !initialFocus.success) {
      await webContents.executeJavaScript(`(function(){ const t = document.querySelector('[data-dm-autofill="true"]'); if (t) t.removeAttribute('data-dm-autofill'); })();`, true);
      return { status: 'lost-focus' };
    }

    // Wait a bit for focus to settle
    await new Promise(resolve => setTimeout(resolve, 200));

    // Select all existing text (if any)
    webContents.sendInputEvent({ type: 'keyDown', keyCode: 'a', modifiers: selectAllModifiers });
    await new Promise(resolve => setTimeout(resolve, 50));
    webContents.sendInputEvent({ type: 'keyUp', keyCode: 'a', modifiers: selectAllModifiers });
    await new Promise(resolve => setTimeout(resolve, 50));
    webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Backspace' });
    await new Promise(resolve => setTimeout(resolve, 50));
    webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Backspace' });
    await new Promise(resolve => setTimeout(resolve, 100));

    // Type the new message character by character with delays
    for (const char of message.split('')) {
      const stillFocused = await ensureFocus();
      if (!stillFocused || !stillFocused.success) {
        await webContents.executeJavaScript(`(function(){ const t = document.querySelector('[data-dm-autofill="true"]'); if (t) t.removeAttribute('data-dm-autofill'); })();`, true);
        return { status: 'lost-focus' };
      }

      // Handle special characters
      let keyCode = char;
      if (char === '\n') {
        keyCode = 'Enter';
      } else if (char === ' ') {
        keyCode = 'Space';
      }
      
      webContents.sendInputEvent({ type: 'char', keyCode: keyCode });
      // Small delay between characters to simulate real typing
      await new Promise(resolve => setTimeout(resolve, 30));
    }

    // Trigger input/change events to let React know about the change
    await webContents.executeJavaScript(`
      (function() {
        const active = document.activeElement;
        if (!active) return;
        const events = ['input', 'change', 'keyup'];
        events.forEach(evt => active.dispatchEvent(new Event(evt, { bubbles: true })));
      })();
    `, true);

    await webContents.executeJavaScript(`(function(){ const target = document.querySelector('[data-dm-autofill="true"]'); if (target) target.removeAttribute('data-dm-autofill'); })();`, true);

    return { status: 'success', selector: focusResult.selector };
  } catch (error) {
    console.error('Error filling message:', error);
    await webContents.executeJavaScript(`(function(){ const target = document.querySelector('[data-dm-autofill="true"]'); if (target) target.removeAttribute('data-dm-autofill'); })();`, true).catch(() => {});
    return { status: 'error', message: error.message };
  }
}

function createInstagramWindow(username, message) {
  const instagramWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      preload: path.join(__dirname, 'preload.js'),
      partition: 'persist:instagram'
    },
    show: false,
    title: `Instagram - ${username}`,
    autoHideMenuBar: true
  });

  instagramWindow.webContents.setUserAgent(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  );

  // Load the profile page (not DM directly)
  const profileUrl = `${INSTAGRAM_BASE_URL}/${username}/`;
  console.log('Loading profile page:', profileUrl);

  instagramWindow.loadURL(profileUrl).catch(err => {
    console.error('Error loading profile:', err);
    instagramWindow.loadURL(INSTAGRAM_BASE_URL).catch(err2 => {
      console.error('Error loading Instagram:', err2);
    });
  });

  instagramWindow.once('ready-to-show', () => {
    instagramWindow.show();
  });

  let hasInjectedMessage = false;

  // Show instructions banner on profile page
  const showProfileInstructions = () => {
    const instructionScript = `
      (function() {
        if (window.__dmHelperBanner) return;
        window.__dmHelperBanner = true;
        
        const banner = document.createElement('div');
        banner.id = '__dmHelperBanner';
        banner.style.cssText = 'position: fixed; bottom: 20px; right: 20px; background: rgba(15,23,42,0.95); color: white; padding: 16px 20px; border-radius: 12px; z-index: 2147483647; font-family: system-ui; box-shadow: 0 12px 24px rgba(15,23,42,0.2); width: 320px; line-height: 1.4; pointer-events: none;';
        banner.innerHTML = '<strong>Almost there!</strong><br />Click the <em>Message</em> button on this profile. Once Instagram opens the DM composer, the message will auto-fill for you.';
        document.body.appendChild(banner);

        setTimeout(() => {
          banner.style.opacity = '0';
          banner.style.transition = 'opacity 0.4s ease';
          setTimeout(() => banner.remove(), 400);
        }, 6000);
      })();
    `;

    instagramWindow.webContents.executeJavaScript(instructionScript).catch(err => {
      console.error('Error showing instructions:', err);
    });
  };

  // Continuous polling to detect when DM composer appears
  let messagePollInterval = null;
  let pollAttempts = 0;
  const MAX_POLL_ATTEMPTS = 60; // 30 seconds (60 * 500ms)

  const startMessagePolling = () => {
    if (messagePollInterval) {
      clearInterval(messagePollInterval);
    }
    
    hasInjectedMessage = false;
    pollAttempts = 0;
    
    console.log('🔍 Starting to poll for message input...');
    
    messagePollInterval = setInterval(async () => {
      pollAttempts++;
      
      if (hasInjectedMessage) {
        clearInterval(messagePollInterval);
        messagePollInterval = null;
        return;
      }

      if (pollAttempts > MAX_POLL_ATTEMPTS) {
        clearInterval(messagePollInterval);
        messagePollInterval = null;
        console.log('⏱️ Stopped polling after 30 seconds');
        return;
      }

      try {
        // Check if we're on a DM page or if message input exists
        const pageInfo = await instagramWindow.webContents.executeJavaScript(`
          (function() {
            const url = window.location.href;
            const selectors = ${JSON.stringify(MESSAGE_INPUT_SELECTORS)};
            let foundInput = false;
            let selector = null;
            
            for (const sel of selectors) {
              const element = document.querySelector(sel);
              if (element && !element.disabled && element.offsetParent !== null) {
                const parentForm = element.closest('form');
                if (parentForm || element.tagName === 'DIV') {
                  foundInput = true;
                  selector = sel;
                  break;
                }
              }
            }
            
            return {
              url: url,
              hasInput: foundInput,
              selector: selector,
              isDM: url.includes('/direct/t/') || url.includes('/direct/inbox')
            };
          })();
        `, true);

        if (pageInfo && pageInfo.hasInput) {
          console.log('✅ Found message input! Attempting to fill...');
          clearInterval(messagePollInterval);
          messagePollInterval = null;

          // Wait a bit more for the input to be fully ready
          setTimeout(async () => {
            const result = await fillMessageInComposer(instagramWindow.webContents, message);
            
            if (result.status === 'success') {
              hasInjectedMessage = true;
              console.log('✅ Message typed successfully via selector:', result.selector);
              
              // Show success notification
              await instagramWindow.webContents.executeJavaScript(`
                (function() {
                  const notice = document.createElement('div');
                  notice.style.cssText = 'position: fixed; top: 10px; right: 10px; background: #10B981; color: white; padding: 15px 20px; border-radius: 8px; z-index: 999999; font-family: system-ui; box-shadow: 0 4px 6px rgba(0,0,0,0.1);';
                  notice.textContent = '✅ Message filled! Click Send below.';
                  document.body.appendChild(notice);
                  setTimeout(() => {
                    notice.style.opacity = '0';
                    notice.style.transition = 'opacity 0.5s';
                    setTimeout(() => notice.remove(), 500);
                  }, 3000);
                })();
              `);
            } else {
              console.warn('Failed to fill message:', result.status);
              // Retry after a delay
              setTimeout(() => startMessagePolling(), 2000);
            }
          }, 500);
        } else if (pollAttempts % 10 === 0) {
          console.log(`⏳ Still waiting for message input... (attempt ${pollAttempts}/${MAX_POLL_ATTEMPTS})`);
        }
      } catch (error) {
        console.error('Error during polling:', error);
      }
    }, 500); // Check every 500ms
  };

  // Inject message when DM page opens (simulate real typing)
  const tryInjectMessage = async () => {
    if (hasInjectedMessage) {
      return;
    }

    try {
      const result = await fillMessageInComposer(instagramWindow.webContents, message);

      if (result.status === 'success') {
        hasInjectedMessage = true;
        console.log('✅ Message typed via selector:', result.selector);
      } else if (result.status === 'wrong-page') {
        console.log('Waiting for DM page before typing...');
      } else if (result.status === 'not-found') {
        console.log('Message input not found yet; will retry.');
      } else {
        console.warn('Unable to type message:', result.status, result.message || '');
      }
    } catch (error) {
      hasInjectedMessage = false;
      console.error('Error typing message:', error);
    }
  };

  // Handle navigation events
  const handleNavigation = (url) => {
    console.log('🧭 Navigated to:', url);

    // Show instructions on profile page
    if (url.startsWith(profileUrl) || url === profileUrl || url.includes(`/${username}/`)) {
      hasInjectedMessage = false;
      setTimeout(() => showProfileInstructions(), 1000);
      // Start polling when on profile page (user might click Message)
      setTimeout(() => startMessagePolling(), 2000);
    }

    // Try to inject when DM page opens
    if (url.includes('/direct/t/') || url.includes('/direct/inbox')) {
      setTimeout(() => {
        tryInjectMessage();
        startMessagePolling(); // Also start polling as backup
      }, 1500);
    }
  };

  instagramWindow.webContents.on('did-finish-load', () => {
    const currentUrl = instagramWindow.webContents.getURL();
    handleNavigation(currentUrl);
  });

  instagramWindow.webContents.on('did-navigate', (_event, url) => {
    handleNavigation(url);
  });

  // Also listen for frame navigation (Instagram uses iframes/modals)
  instagramWindow.webContents.on('did-frame-finish-load', (_event, isMainFrame) => {
    if (isMainFrame) {
      const currentUrl = instagramWindow.webContents.getURL();
      handleNavigation(currentUrl);
    }
  });

  // Clean up polling when window closes
  instagramWindow.on('closed', () => {
    if (messagePollInterval) {
      clearInterval(messagePollInterval);
      messagePollInterval = null;
    }
  });
}

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC handlers
ipcMain.handle('send-dm', async (event, { username, message }) => {
  try {
    if (!username || typeof username !== 'string') {
      return { success: false, error: 'Invalid username' };
    }
    
    if (!message || typeof message !== 'string') {
      return { success: false, error: 'Invalid message' };
    }

    const cleanUsername = username.replace('@', '').trim();
    
    if (cleanUsername.length === 0) {
      return { success: false, error: 'Username cannot be empty' };
    }

    createInstagramWindow(cleanUsername, message);
    return { success: true };
  } catch (error) {
    console.error('Error creating Instagram window:', error);
    return { 
      success: false, 
      error: error.message || 'An unexpected error occurred' 
    };
  }
});

// Alternative: Open in default browser
ipcMain.handle('open-dm-browser', async (event, { username, message }) => {
  try {
    const cleanUsername = username.replace('@', '').trim();
    const dmUrl = INSTAGRAM_DM_URL(cleanUsername);
    
    await shell.openExternal(dmUrl);
    
    return { 
      success: true, 
      message: `Opened Instagram in your default browser.\n\nPlease paste this message manually:\n\n${message}` 
    };
  } catch (error) {
    return { 
      success: false, 
      error: error.message || 'Failed to open browser' 
    };
  }
});