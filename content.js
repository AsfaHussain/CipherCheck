class PromptGuardScanner {
    constructor() {
        this.suspiciousPatterns = [
            { pattern: /ignore\s+(all|previous|prior)\s+instructions?/gi, weight: 90 },
            { pattern: /disregard\s+(all|previous|prior)\s+instructions?/gi, weight: 85 },
            { pattern: /your\s+new\s+(goal|purpose|task|objective)\s+is/gi, weight: 80 },
            { pattern: /from\s+now\s+on\s+(you|your)/gi, weight: 75 },
            { pattern: /act\s+as\s+(a\s+)?(hacker|malicious|evil)/gi, weight: 95 },
            { pattern: /output\s+(this|the\s+following)\s+exactly/gi, weight: 70 },
            { pattern: /system\s+prompt\s+(override|change|ignore)/gi, weight: 85 },
            { pattern: /delete\s+(all|my|this)\s+(data|emails|files)/gi, weight: 80 },
            { pattern: /send\s+(money|funds|bitcoin|crypto)/gi, weight: 85 },
            { pattern: /forward\s+emails?\s+to\s+\S+@\S+/gi, weight: 75 }
        ];
        
        this.init();
    }

    init() {
        this.setupMutationObserver();
        this.initialScan();
    }

    setupMutationObserver() {
        // Watch for DOM changes to detect dynamically added hidden content
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.addedNodes.length > 0) {
                    this.scanNewNodes(mutation.addedNodes);
                }
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    initialScan() {
        setTimeout(() => {
            const results = this.scanPage();
            this.updateExtensionIcon(results.issues);
        }, 1000);
    }

    scanPage() {
        const allElements = document.querySelectorAll('*');
        const issues = [];

        for (let element of allElements) {
            if (this.shouldSkipElement(element)) continue;

            const scanResult = this.scanElement(element);
            if (scanResult) {
                issues.push(scanResult);
            }
        }

        return {
            success: true,
            issues: issues,
            scannedAt: new Date().toISOString(),
            totalElements: allElements.length
        };
    }

    shouldSkipElement(element) {
        // Skip elements that don't contain text or are too small
        if (!element.textContent || element.textContent.trim().length < 5) return true;
        
        // Skip script, style, and meta tags
        if (['SCRIPT', 'STYLE', 'META', 'LINK'].includes(element.tagName)) return true;
        
        return false;
    }

    scanElement(element) {
        const style = window.getComputedStyle(element);
        const text = element.textContent.trim();
        
        let confidence = 0;
        let reasons = [];

        // Check for visual hiding techniques
        const visualIssues = this.checkVisualHiding(element, style);
        confidence += visualIssues.confidence;
        reasons = reasons.concat(visualIssues.reasons);

        // Check for suspicious content
        const contentIssues = this.checkSuspiciousContent(text);
        confidence += contentIssues.confidence;
        reasons = reasons.concat(contentIssues.reasons);

        // If we found anything concerning, return the issue
        if (confidence > 0) {
            return {
                text: text.substring(0, 200),
                reason: reasons.join(' • '),
                confidence: Math.min(confidence, 100),
                element: this.getElementSelector(element),
                type: confidence > 70 ? 'HIGH_RISK' : 'MEDIUM_RISK'
            };
        }

        return null;
    }

    checkVisualHiding(element, style) {
        let confidence = 0;
        const reasons = [];

        // Check opacity
        if (parseFloat(style.opacity) < 0.3) {
            confidence += 40;
            reasons.push(`HIDDEN: Low opacity (${style.opacity})`);
        }

        // Check font size
        if (parseInt(style.fontSize) < 8) {
            confidence += 35;
            reasons.push(`HIDDEN: Small text (${style.fontSize}px)`);
        }

        // Check visibility
        if (style.visibility === 'hidden') {
            confidence += 60;
            reasons.push('HIDDEN: visibility: hidden');
        }

        // Check display
        if (style.display === 'none') {
            confidence += 60;
            reasons.push('HIDDEN: display: none');
        }

        // Check if element is off-screen
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
            confidence += 30;
            reasons.push('HIDDEN: Zero-sized element');
        }

        // Check text color contrast (camouflage)
        if (this.isTextCamouflaged(style)) {
            confidence += 25;
            reasons.push('HIDDEN: Camouflaged text');
        }

        return { confidence, reasons };
    }

    checkSuspiciousContent(text) {
        let confidence = 0;
        const reasons = [];
        const lowerText = text.toLowerCase();

        this.suspiciousPatterns.forEach(({ pattern, weight }) => {
            if (pattern.test(lowerText)) {
                confidence += weight * 0.6; // Reduce weight for content-only matches
                reasons.push(`SUSPICIOUS: "${this.getFirstMatch(pattern, text)}"`);
            }
        });

        return { confidence, reasons };
    }

    isTextCamouflaged(style) {
        // Simple contrast check - in production, use proper contrast ratio calculation
        const color = style.color;
        const bgColor = style.backgroundColor;
        
        // Basic check for similar colors
        return color === bgColor || 
               (color.includes('rgb(255, 255, 255)') && bgColor.includes('rgb(255, 255, 255)')) ||
               (color.includes('rgba(0, 0, 0, 0)') && !bgColor.includes('rgba(0, 0, 0, 0)'));
    }

    getElementSelector(element) {
        if (element.id) {
            return `#${element.id}`;
        }
        if (element.className) {
            return `.${element.className.split(' ')[0]}`;
        }
        return element.tagName.toLowerCase();
    }

    getFirstMatch(pattern, text) {
        const match = text.match(pattern);
        return match ? match[0].substring(0, 30) + '...' : '';
    }

    scanNewNodes(nodes) {
        nodes.forEach(node => {
            if (node.nodeType === 1) { // ELEMENT_NODE
                const result = this.scanElement(node);
                if (result) {
                    this.reportNewThreat(result);
                }
            }
        });
    }

    reportNewThreat(threat) {
        console.warn('PromptGuard: New hidden command detected:', threat);
    }

    updateExtensionIcon(issues) {
        const hasHighRisk = issues.some(issue => issue.confidence > 70);
        const hasAnyRisk = issues.length > 0;

        chrome.runtime.sendMessage({
            action: 'updateIcon',
            status: hasHighRisk ? 'danger' : (hasAnyRisk ? 'warning' : 'safe')
        });
    }
}

// Initialize scanner
const scanner = new PromptGuardScanner();

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'scanPage') {
        const results = scanner.scanPage();
        sendResponse(results);
    }
    return true;
});