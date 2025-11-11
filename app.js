/**
 * Yaadannoo - Note Taking Application
 * Main JavaScript Module
 */

document.addEventListener('DOMContentLoaded', () => {
    // ============================================
    // Initialize Services
    // ============================================
    const notyf = new Notyf({ 
        duration: 4000, 
        position: { x: 'right', y: 'top' }, 
        types: [
            { type: 'success', background: '#28a745', icon: { className: 'feather-check', tagName: 'i' } }, 
            { type: 'error', background: '#dc3545', icon: { className: 'feather-x', tagName: 'i' } }, 
            { type: 'warning', background: '#ffc107', icon: { className: 'feather-alert-triangle', tagName: 'i' } }
        ] 
    });
    
    // ============================================
    // DOM Elements
    // ============================================
    const docListContainer = document.getElementById('doc-list');
    const editorArea = document.getElementById('editor-area');
    const editorBody = document.querySelector('.editor-body');
    const createBtn = document.getElementById('create-btn');
    const syncBtn = document.getElementById('sync-btn');
    const ttsBtn = document.getElementById('tts-btn');
    const mainHeader = document.querySelector('.main-header');
    const promptInput = document.getElementById('prompt-input');
    const sendPromptBtn = document.getElementById('send-prompt-btn');
    const floatingToolbar = document.getElementById('floating-toolbar');
    const textStyleBtn = document.getElementById('text-style-btn');
    const textStyleMenu = document.getElementById('text-style-menu');
    const currentStyleLabel = document.getElementById('current-style-label');
    const moreOptionsBtn = document.getElementById('more-options-btn');
    const moreOptionsMenu = document.getElementById('more-options-menu');
    const searchInput = document.getElementById('search-input');
    const helpBtn = document.getElementById('help-btn');
    
    // ============================================
    // App State
    // ============================================
    let documents = JSON.parse(localStorage.getItem('yaadannooDocuments')) || [
        { 
            id: Date.now(), 
            title: 'Meet Yaadannoo', 
            content: '<h1>Meet Yaadannoo</h1><p>This is your new rich text editor. <b>Select this bold text</b> to see the formatting toolbar appear. You can create headers, titles, and more. Try the AI tools in the header like ✨<b>Improve</b>✨ or 🌐<b>Translate</b>🌐!</p><blockquote>Or create a blockquote like this one.</blockquote>', 
            lastModified: 'Oct 9, 09:02' 
        }, 
        { 
            id: Date.now() + 1, 
            title: 'Shopping List', 
            content: '<ul><li>Milk</li><li>Bread</li><li><strike>Cheese</strike></li></ul>', 
            lastModified: 'Oct 9, 09:07' 
        }, 
        { 
            id: Date.now() + 2, 
            title: 'Project Idea', 
            content: '<p>A great new project idea.</p>', 
            lastModified: 'Feb 20, 11:43' 
        }
    ];
    
    let activeDocId = documents.length > 0 ? documents[0].id : null;
    let isSyncing = false;
    let undoStack = [];
    let typingTimer;
    const originalTTSHTML = ttsBtn.innerHTML;
    const API_URL = 'http://localhost:8000/tts';

    // ============================================
    // Core App Functions
    // ============================================
    
    /**
     * Save documents to localStorage
     */
    const saveToLocalStorage = () => {
        localStorage.setItem('yaadannooDocuments', JSON.stringify(documents));
    };
    
    /**
     * Render the document list in the sidebar
     * @param {Array} docsToRender - Documents to render (defaults to all documents)
     */
    const renderDocList = (docsToRender = documents) => {
        docListContainer.innerHTML = '';
        
        docsToRender.forEach(doc => {
            const docItem = document.createElement('div');
            docItem.className = 'doc-item';
            docItem.dataset.id = doc.id;
            
            if (doc.id === activeDocId) {
                docItem.classList.add('active');
            }
            
            docItem.innerHTML = `
                <h3>${doc.title}</h3>
                <p>${doc.lastModified}</p>
                <button class="delete-btn" title="Delete note">
                    <i data-feather="trash-2"></i>
                </button>
            `;
            
            docItem.addEventListener('click', () => switchDocument(doc.id));
            
            const deleteBtn = docItem.querySelector('.delete-btn');
            if (doc.id === activeDocId) {
                deleteBtn.style.display = 'none';
            } else {
                deleteBtn.style.display = 'block';
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    deleteDocument(doc.id);
                });
            }
            
            docListContainer.appendChild(docItem);
        });
        
        feather.replace({ 'scale': 1 });
    };
    
    /**
     * Load the active document into the editor
     */
    const loadDocument = () => {
        if (!activeDocId) {
            editorArea.innerHTML = '';
            return;
        }
        
        const activeDoc = documents.find(doc => doc.id === activeDocId);
        if (activeDoc) {
            editorArea.innerHTML = activeDoc.content;
        }
    };
    
    /**
     * Switch to a different document
     * @param {number} id - Document ID to switch to
     */
    const switchDocument = (id) => {
        activeDocId = id;
        loadDocument();
        renderDocList();
    };
    
    /**
     * Create a new document
     */
    const createNewDocument = () => {
        const newId = Date.now();
        const newDoc = {
            id: newId,
            title: 'Untitled',
            content: '<p></p>',
            lastModified: 'just now'
        };
        
        documents.unshift(newDoc);
        activeDocId = newId;
        loadDocument();
        renderDocList();
        saveToLocalStorage();
        editorArea.focus();
    };
    
    /**
     * Delete a document with undo functionality
     * @param {number} idToDelete - Document ID to delete
     */
    const deleteDocument = (idToDelete) => {
        if (documents.length <= 1) {
            notyf.warning('Cannot delete the last note.');
            return;
        }
        
        const docIndex = documents.findIndex(d => d.id === idToDelete);
        if (docIndex === -1) return;
        
        const docToDelete = documents[docIndex];
        documents.splice(docIndex, 1);
        
        if (activeDocId === idToDelete) {
            activeDocId = documents.length > 0 ? documents[0].id : null;
        }
        
        saveToLocalStorage();
        renderDocList();
        loadDocument();
        
        // Undo functionality
        const stackId = 'undo-' + Date.now();
        const truncatedTitle = (docToDelete.title || 'Untitled').substring(0, 40);
        const toastMessage = `Note deleted: "${truncatedTitle}". <button id="${stackId}" class="notyf-undo-btn">Undo</button>`;
        
        notyf.open({
            type: 'warning',
            message: toastMessage,
            duration: 7000,
            dismissible: false
        });
        
        const timeoutId = setTimeout(() => {
            undoStack = undoStack.filter(s => s.stackId !== stackId);
        }, 7000);
        
        undoStack.push({
            stackId,
            doc: docToDelete,
            index: docIndex,
            timeoutId
        });
        
        setTimeout(() => {
            const undoBtn = document.getElementById(stackId);
            if (undoBtn) {
                undoBtn.addEventListener('click', () => {
                    const entryIdx = undoStack.findIndex(s => s.stackId === stackId);
                    if (entryIdx === -1) return;
                    
                    const entry = undoStack[entryIdx];
                    clearTimeout(entry.timeoutId);
                    
                    documents.splice(Math.min(entry.index, documents.length), 0, entry.doc);
                    saveToLocalStorage();
                    renderDocList();
                    activeDocId = entry.doc.id;
                    loadDocument();
                    notyf.success('Note restored!');
                    undoStack.splice(entryIdx, 1);
                });
            }
        }, 50);
    };
    
    /**
     * Save the current document
     * @param {boolean} isManual - Whether this is a manual save
     */
    const saveCurrentDocument = (isManual = false) => {
        if (!activeDocId) return;
        
        const activeDoc = documents.find(doc => doc.id === activeDocId);
        if (activeDoc) {
            const newContent = editorArea.innerHTML;
            
            if (activeDoc.content === newContent && !isManual) return;
            
            activeDoc.content = newContent;
            
            // Extract title from first element
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = newContent;
            const firstElementText = tempDiv.firstElementChild?.textContent.trim();
            activeDoc.title = firstElementText ? firstElementText.substring(0, 30) : 'Untitled';
            
            // Update timestamp
            const now = new Date();
            activeDoc.lastModified = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
            
            // Move to top of list
            const docIndex = documents.findIndex(doc => doc.id === activeDocId);
            if (docIndex > 0) {
                const [updatedDoc] = documents.splice(docIndex, 1);
                documents.unshift(updatedDoc);
            }
            
            renderDocList();
            saveToLocalStorage();
        }
    };
    
    /**
     * Extract plain text from HTML
     * @param {string} html - HTML content
     * @returns {string} Plain text
     */
    const getPlainText = (html) => {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        return tempDiv.textContent || tempDiv.innerText || '';
    };

    // ============================================
    // AI & API Functions
    // ============================================
    
    /**
     * Mock API call for AI actions
     * @param {string} text - Text to process
     * @param {string} action - Action type
     * @returns {Promise<string>} Processed text
     */
    const mockApiCall = (text, action) => {
        return new Promise(resolve => {
            setTimeout(() => {
                switch (action) {
                    case 'fix':
                        resolve(text.trim().replace(/i/g, 'I').replace(/\s+/g, ' '));
                        break;
                    case 'translate':
                        resolve(`Translated: ${text.split('').reverse().join('')}`);
                        break;
                    case 'improve':
                        resolve(`✨ ${text.toUpperCase()} ✨`);
                        break;
                    case 'prompt':
                        resolve(`<p><i>(AI response to: "${text}")</i> This is a generated paragraph based on your request.</p>`);
                        break;
                    default:
                        resolve(text);
                }
            }, 1500);
        });
    };
    
    /**
     * Get selected text from editor
     * @returns {string} Selected text
     */
    const getSelectionText = () => {
        const selection = window.getSelection();
        return selection.rangeCount > 0 ? selection.toString().trim() : '';
    };
    
    /**
     * Replace selected text with new text
     * @param {string} newText - New text to insert
     */
    const replaceSelection = (newText) => {
        document.execCommand('insertText', false, newText);
    };
    
    /**
     * Handle AI action on selected text
     * @param {HTMLElement} button - Button element
     * @param {string} action - Action type
     */
    const handleAiAction = async (button, action) => {
        const selectedText = getSelectionText();
        
        if (!selectedText) {
            notyf.warning(`Please select text to '${action}'.`);
            return;
        }
        
        const originalHtml = button.innerHTML;
        button.innerHTML = '<i data-feather="loader" class="spin"></i>';
        button.disabled = true;
        feather.replace();
        
        try {
            const result = await mockApiCall(selectedText, action);
            replaceSelection(result);
        } catch (error) {
            notyf.error('AI tool failed.');
        } finally {
            button.innerHTML = originalHtml;
            button.disabled = false;
            feather.replace();
        }
    };
    
    /**
     * Handle AI prompt send
     */
    const handlePromptSend = async () => {
        const prompt = promptInput.value.trim();
        
        if (!prompt) {
            notyf.warning('Please enter a prompt.');
            return;
        }
        
        const selectedText = getSelectionText();
        const fullPrompt = selectedText ? `${prompt}: "${selectedText}"` : prompt;
        
        sendPromptBtn.disabled = true;
        sendPromptBtn.innerHTML = '<i data-feather="loader" class="spin"></i>';
        feather.replace();
        
        try {
            const result = await mockApiCall(fullPrompt, 'prompt');
            
            if (selectedText) {
                replaceSelection(result);
            } else {
                editorArea.focus();
                document.execCommand('insertHTML', false, result);
            }
            
            promptInput.value = '';
        } catch (e) {
            notyf.error('AI prompt failed.');
        } finally {
            sendPromptBtn.disabled = false;
            sendPromptBtn.innerHTML = '<i data-feather="arrow-right"></i>';
            feather.replace();
        }
    };
    
    /**
     * Reset TTS button to original state
     */
    const resetTTSButton = () => {
        ttsBtn.disabled = false;
        ttsBtn.innerHTML = originalTTSHTML;
        feather.replace();
    };
    
    /**
     * Play text-to-speech for given text
     * @param {string} text - Text to read aloud
     */
    const playTTS = async (text) => {
        if (!text.trim()) {
            notyf.warning('Nothing to read.');
            return;
        }
        
        ttsBtn.disabled = true;
        ttsBtn.innerHTML = '<i data-feather="loader" class="spin"></i><span>Loading...</span>';
        feather.replace();
        
        const ttsNotification = notyf.open({
            type: 'info',
            message: 'Generating audio...',
            duration: 0,
            dismissible: false
        });
        
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text })
            });
            
            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || 'API error');
            }
            
            const audioBlob = await response.blob();
            const audioUrl = URL.createObjectURL(audioBlob);
            const audio = new Audio(audioUrl);
            
            ttsNotification.message = 'Reading aloud...';
            audio.play();
            
            audio.onended = () => {
                notyf.dismiss(ttsNotification);
                notyf.success('Finished reading.');
                resetTTSButton();
                URL.revokeObjectURL(audioUrl);
            };
            
            audio.onerror = () => {
                notyf.dismiss(ttsNotification);
                notyf.error('Audio playback error.');
                resetTTSButton();
            };
        } catch (error) {
            notyf.dismiss(ttsNotification);
            console.error('TTS Error:', error);
            notyf.error(`TTS Failed: ${error.message}`);
            resetTTSButton();
        }
    };
    
    /**
     * Read the current note aloud
     */
    const readCurrentNoteAloud = () => {
        const text = editorArea.innerText;
        playTTS(text);
    };
    
    // ============================================
    // Editor & Toolbar Functions
    // ============================================
    
    /**
     * Update toolbar button states based on current selection
     */
    const updateToolbarState = () => {
        ['bold', 'italic', 'underline', 'strikeThrough'].forEach(format => {
            const button = floatingToolbar.querySelector(`[data-format="${format}"]`);
            if (button) {
                button.classList.toggle('active', document.queryCommandState(format));
            }
        });
        
        let blockType = document.queryCommandValue('formatBlock').toUpperCase();
        currentStyleLabel.textContent = {
            H1: 'Header',
            H2: 'Title',
            H3: 'Subtitle',
            BLOCKQUOTE: 'Quote'
        }[blockType] || 'Text';
    };
    
    /**
     * Handle formatting commands
     * @param {Event} e - Event object
     */
    const handleFormat = (e) => {
        e.preventDefault();
        const button = e.target.closest('[data-format]');
        if (button) {
            document.execCommand(button.dataset.format, false, button.dataset.value || null);
        }
    };
    
    /**
     * Toggle dropdown menu
     * @param {HTMLElement} menu - Menu element
     * @param {HTMLElement} button - Button element
     */
    const toggleDropdown = (menu, button) => {
        if (menu.classList.contains('show')) {
            menu.classList.remove('show');
            return;
        }
        
        document.querySelectorAll('.dropdown-menu.show').forEach(m => m.classList.remove('show'));
        
        const toolbarRect = button.closest('#floating-toolbar, .main-header').getBoundingClientRect();
        
        menu.style.visibility = 'hidden';
        menu.style.display = 'block';
        const menuHeight = menu.offsetHeight;
        menu.style.visibility = '';
        menu.style.display = '';
        
        if (toolbarRect.top < menuHeight + 8) {
            menu.style.bottom = 'auto';
            menu.style.top = `calc(100% + 8px)`;
        } else {
            menu.style.top = 'auto';
            menu.style.bottom = `calc(100% + 8px)`;
        }
        
        menu.classList.add('show');
    };

    // ============================================
    // Event Listeners
    // ============================================
    
    // Selection change for floating toolbar
    document.addEventListener('selectionchange', () => {
        const selection = window.getSelection();
        
        if (!selection.rangeCount || selection.isCollapsed || !editorArea.contains(selection.anchorNode)) {
            floatingToolbar.style.display = 'none';
            return;
        }
        
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        
        if (rect.width === 0 && rect.height === 0) {
            floatingToolbar.style.display = 'none';
            return;
        }
        
        const editorBodyRect = editorBody.getBoundingClientRect();
        floatingToolbar.style.display = 'flex';
        
        let top = (rect.top - editorBodyRect.top) + editorArea.scrollTop - floatingToolbar.offsetHeight - 8;
        if (top < editorArea.scrollTop) {
            top = (rect.bottom - editorBodyRect.top) + editorArea.scrollTop + 8;
        }
        
        let left = (rect.left - editorBodyRect.left) + (rect.width / 2) - (floatingToolbar.offsetWidth / 2);
        left = Math.max(16, Math.min(left, editorBody.clientWidth - floatingToolbar.offsetWidth - 16));
        
        floatingToolbar.style.top = `${top}px`;
        floatingToolbar.style.left = `${left}px`;
        
        updateToolbarState();
    });
    
    // Floating toolbar formatting
    floatingToolbar.addEventListener('mousedown', handleFormat);
    
    // Dropdown toggles
    textStyleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleDropdown(textStyleMenu, textStyleBtn);
    });
    
    moreOptionsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleDropdown(moreOptionsMenu, moreOptionsBtn);
    });
    
    // Create new document
    createBtn.addEventListener('click', createNewDocument);
    
    // Sync button
    syncBtn.addEventListener('click', () => {
        isSyncing = !isSyncing;
        syncBtn.classList.toggle('syncing', isSyncing);
        
        const icon = syncBtn.querySelector('i');
        const text = syncBtn.querySelector('span');
        
        if (isSyncing) {
            icon.dataset.feather = 'check-circle';
            text.textContent = 'Syncing enabled';
            notyf.success('Cloud sync enabled.');
        } else {
            icon.dataset.feather = 'refresh-cw';
            text.textContent = 'Enable syncing';
            notyf.open({ type: 'warning', message: 'Cloud sync disabled.' });
        }
        
        feather.replace();
    });
    
    // Auto-save on input
    editorArea.addEventListener('input', () => {
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => saveCurrentDocument(false), 1000);
    });
    
    // Main header toolbar actions
    mainHeader.addEventListener('click', (e) => {
        const button = e.target.closest('.tool-button[data-action]');
        if (!button) return;
        
        const action = button.dataset.action;
        
        switch (action) {
            case 'undo':
                document.execCommand('undo');
                break;
            case 'redo':
                document.execCommand('redo');
                break;
            case 'fix':
            case 'translate':
            case 'improve':
                handleAiAction(button, action);
                break;
            case 'copy':
                navigator.clipboard.writeText(editorArea.innerText).then(() => notyf.success('Copied!'));
                break;
            case 'save':
                saveCurrentDocument(true);
                const saveIcon = button.querySelector('i');
                saveIcon.classList.add('flash-save');
                setTimeout(() => saveIcon.classList.remove('flash-save'), 500);
                break;
        }
    });
    
    // AI prompt
    sendPromptBtn.addEventListener('click', handlePromptSend);
    promptInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handlePromptSend();
        }
    });
    
    // Text-to-speech
    ttsBtn.addEventListener('click', readCurrentNoteAloud);
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'r') {
            e.preventDefault();
            readCurrentNoteAloud();
        }
    });
    
    // Search functionality
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim().toLowerCase();
        
        if (!query) {
            renderDocList();
            return;
        }
        
        const filteredDocs = documents.filter(doc => {
            const title = (doc.title || '').toLowerCase();
            const content = getPlainText(doc.content).toLowerCase();
            return title.includes(query) || content.includes(query);
        });
        
        renderDocList(filteredDocs);
    });
    
    // Close dropdowns on click outside
    document.addEventListener('click', () => {
        document.querySelectorAll('.dropdown-menu.show').forEach(m => m.classList.remove('show'));
    });

    // ============================================
    // Shepherd.js Tour
    // ============================================
    
    const tour = new Shepherd.Tour({
        useModalOverlay: true,
        defaultStepOptions: {
            cancelIcon: { enabled: true },
            classes: 'shepherd-custom-theme',
            scrollTo: { behavior: 'smooth', block: 'center' },
            highlightClass: 'shepherd-highlight'
        }
    });

    tour.addSteps([
        {
            id: 'welcome',
            title: 'Welcome to Yaadannoo! 👋',
            text: 'This tour will guide you through every feature of the app.',
            buttons: [{ text: 'Next →', action: tour.next }]
        },
        {
            id: 'note-list',
            title: 'Your Notes',
            text: 'All your notes appear here. The most recently edited is always at the top.',
            attachTo: { element: '#doc-list', on: 'right' },
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ]
        },
        {
            id: 'create-note',
            title: 'Create Notes',
            text: 'Click this button to create a new, blank note anytime.',
            attachTo: { element: '#creation-tools-group', on: 'bottom' },
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ]
        },
        {
            id: 'search',
            title: 'Search Your Notes',
            text: 'Instantly find the note you\'re looking for by searching here.',
            attachTo: { element: '#search-tour-target', on: 'bottom' },
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ]
        },
        {
            id: 'editor',
            title: 'The Editor Canvas',
            text: 'This is where you\'ll write and edit your thoughts. It supports rich text for easy formatting.',
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ],
            when: {
                show: () => { editorArea.classList.add('shepherd-highlight'); },
                hide: () => { editorArea.classList.remove('shepherd-highlight'); }
            }
        },
        {
            id: 'floating-toolbar',
            title: 'Quick Formatting',
            text: 'When you select text, this handy toolbar appears for quick formatting like <b>bold</b>, <i>italics</i>, and more options under the "..." button.',
            attachTo: { element: '#floating-toolbar', on: 'bottom' },
            beforeShowPromise: () => new Promise(resolve => {
                const boldEl = editorArea.querySelector('b');
                if (boldEl) {
                    const range = document.createRange();
                    range.selectNodeContents(boldEl);
                    window.getSelection().removeAllRanges();
                    window.getSelection().addRange(range);
                }
                setTimeout(resolve, 300);
            }),
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ]
        },
        {
            id: 'ai-tools',
            title: 'AI-Powered Tools',
            text: 'Select text and use these tools to fix grammar, translate, or improve your writing instantly.',
            attachTo: { element: '#ai-tools-group', on: 'bottom' },
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ]
        },
        {
            id: 'history-tools',
            title: 'History Tools',
            text: 'Easily undo and redo your changes with these buttons.',
            attachTo: { element: '#history-tools-group', on: 'bottom' },
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ]
        },
        {
            id: 'file-tools',
            title: 'File and Help',
            text: 'Copy your note or manually save. You can also restart this tour from the help button!',
            attachTo: { element: '#file-tools-group', on: 'bottom' },
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ]
        },
        {
            id: 'ai-prompt',
            title: 'Generative AI',
            text: 'Need ideas or a first draft? Ask the AI to write something for you!',
            attachTo: { element: '.editor-footer', on: 'top' },
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Next →', action: tour.next }
            ]
        },
        {
            id: 'sync',
            title: 'Cloud Sync',
            text: 'Click here to enable cloud syncing to access your notes from anywhere.',
            attachTo: { element: '#sync-btn', on: 'top' },
            buttons: [
                { text: '← Back', action: tour.back, secondary: true },
                { text: 'Finish 🎉', action: tour.complete }
            ]
        },
    ]);

    helpBtn.addEventListener('click', () => {
        window.getSelection().removeAllRanges();
        tour.start();
    });

    if (!localStorage.getItem('yaadannooTourCompleted')) {
        setTimeout(() => tour.start(), 500);
    }

    const markTourAsCompleted = () => {
        localStorage.setItem('yaadannooTourCompleted', 'true');
        window.getSelection().removeAllRanges();
    };

    tour.on('complete', markTourAsCompleted);
    tour.on('cancel', markTourAsCompleted);

    // ============================================
    // Initial Load
    // ============================================
    renderDocList();
    loadDocument();
    feather.replace();
});
