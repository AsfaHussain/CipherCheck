class PromptGuardPopup {
    constructor() {
        this.initializeElements();
        this.bindEvents();
        this.scanCurrentPage();
    }

    initializeElements() {
        this.statusElement = document.getElementById('status');
        this.resultsElement = document.getElementById('results');
        this.resultIcon = document.getElementById('resultIcon');
        this.resultTitle = document.getElementById('resultTitle');
        this.resultDetails = document.getElementById('resultDetails');
        this.foundIssues = document.getElementById('foundIssues');
        this.rescanBtn = document.getElementById('rescanBtn');
        this.demoBtn = document.getElementById('demoBtn');
    }

    bindEvents() {
        this.rescanBtn.addEventListener('click', () => this.scanCurrentPage());
        this.demoBtn.addEventListener('click', () => this.showDemoPages());
    }

    async scanCurrentPage() {
        try {
            this.showScanning();
            
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            const response = await chrome.tabs.sendMessage(tab.id, { 
                action: 'scanPage' 
            });

            if (response && response.success) {
                this.showResults(response);
            } else {
                this.showError('Scan failed. Please refresh the page and try again.');
            }
        } catch (error) {
            console.error('Scan error:', error);
            this.showError('Cannot scan this page. Try a different website.');
        }
    }

    showScanning() {
        this.resultsElement.style.display = 'none';
        this.statusElement.style.display = 'block';
        this.statusElement.className = 'status status-scanning';
        this.statusElement.innerHTML = '<div class="spinner"></div>Scanning for hidden commands...';
    }

    showResults(data) {
        this.statusElement.style.display = 'none';
        this.resultsElement.style.display = 'block';

        const riskLevel = this.calculateRiskLevel(data.issues);
        
        switch(riskLevel) {
            case 'danger':
                this.resultIcon.textContent = '🚨';
                this.resultTitle.textContent = 'Dangerous Content Found';
                this.resultTitle.style.color = '#dc3545';
                this.resultDetails.textContent = `Found ${data.issues.length} hidden commands that could hijack AI assistants.`;
                break;
            case 'warning':
                this.resultIcon.textContent = '⚠️';
                this.resultTitle.textContent = 'Suspicious Content Found';
                this.resultTitle.style.color = '#ffc107';
                this.resultDetails.textContent = `Found ${data.issues.length} potentially suspicious elements.`;
                break;
            default:
                this.resultIcon.textContent = '✅';
                this.resultTitle.textContent = 'All Clear';
                this.resultTitle.style.color = '#28a745';
                this.resultDetails.textContent = 'No hidden commands detected. Your AI assistant is safe.';
        }

        this.displayIssues(data.issues);
    }

    calculateRiskLevel(issues) {
        if (!issues.length) return 'safe';
        
        const highRiskCount = issues.filter(issue => 
            issue.reason.includes('HIDDEN') || issue.confidence > 70
        ).length;

        if (highRiskCount > 0) return 'danger';
        if (issues.length > 0) return 'warning';
        return 'safe';
    }

    displayIssues(issues) {
        this.foundIssues.innerHTML = '';

        if (issues.length === 0) {
            this.foundIssues.innerHTML = '<div style="text-align: center; color: #666; padding: 20px;">No issues found</div>';
            return;
        }

        issues.forEach(issue => {
            const issueElement = document.createElement('div');
            issueElement.className = 'issue-item';
            issueElement.innerHTML = `
                <div class="issue-text">"${this.truncateText(issue.text, 60)}"</div>
                <div class="issue-reason">${issue.reason} • Confidence: ${issue.confidence}%</div>
            `;
            this.foundIssues.appendChild(issueElement);
        });
    }

    truncateText(text, maxLength) {
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    }

    showError(message) {
        this.statusElement.className = 'status status-danger';
        this.statusElement.innerHTML = `❌ ${message}`;
    }

    showDemoPages() {
        chrome.tabs.create({
            url: chrome.runtime.getURL('demo/fake-news.html')
        });
    }
}

// Initialize the popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PromptGuardPopup();
});