import { Component, OnInit, HostListener, ViewChild, ElementRef, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

@Component({
  selector: 'app-chat',
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.scss']
})
export class ChatComponent implements OnInit, AfterViewInit {
  @ViewChild('messageContainer') private messageContainer!: ElementRef<HTMLDivElement>;
  
  messages: { text: string, sender: 'user' | 'bot', programs?: any[], timestamp?: Date }[] = [];
  newMessage: string = '';
  isLoading: boolean = false;
  isLoggedIn: boolean = false;
  conversations: any[] = [];
  currentConversationId: string | null = null;
  showHistoryPanel: boolean = false;
  clickedInsideHistory: boolean = false;

  constructor(
    private router: Router,
    private http: HttpClient,
    private modalService: NgbModal,
    private sanitizer: DomSanitizer,
    private cdRef: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    const token = localStorage.getItem('token');
    this.isLoggedIn = !!token;
    this.loadLatestConversation();
    this.loadUserConversations();
  }

  ngAfterViewInit(): void {
    this.scrollToBottom();
  }

  private scrollToBottom(): void {
    if (this.messageContainer) {
      try {
        setTimeout(() => {
          const element = this.messageContainer.nativeElement;
          element.scrollTop = element.scrollHeight;
        }, 0);
      } catch (err) {
        console.error('Error scrolling to bottom:', err);
      }
    }
  }

  toggleHistory(): void {
    this.showHistoryPanel = !this.showHistoryPanel;
  }

  onHistoryClick(): void {
    this.clickedInsideHistory = true;
  }

  @HostListener('document:click')
  onClickOutside(): void {
    if (!this.clickedInsideHistory && this.showHistoryPanel) {
      this.showHistoryPanel = false;
    }
    this.clickedInsideHistory = false;
  }

  loadLatestConversation(): void {
    const token = localStorage.getItem('token');
    if (!token) {
      this.messages.push({
        text: "Hello! I'm MobAi. How can I help you today?",
        sender: 'bot',
        timestamp: new Date()
      });
      this.scrollToBottom();
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `${token}`
    });

    this.http.get<any>('http://127.0.0.1:5000/chat/conversation/latest', { headers })
      .subscribe({
        next: (response) => {
          if (response.success && response.conversation) {
            this.currentConversationId = response.conversation._id;
            this.messages = response.conversation.questions.map((q: any) => ([
              { text: q.questionText, sender: 'user', timestamp: q.timestamp },
              { text: q.answerText, sender: 'bot', timestamp: q.timestamp }
            ])).flat();
            this.cdRef.detectChanges();
            this.scrollToBottom();
          } else {
            this.messages.push({
              text: "Hello! I'm MobAi. How can I help you today?",
              sender: 'bot',
              timestamp: new Date()
            });
            this.cdRef.detectChanges();
            this.scrollToBottom();
          }
        },
        error: (error) => {
          console.error('Error loading conversation:', error);
          this.messages.push({
            text: "Hello! I'm MobAi. How can I help you today?",
            sender: 'bot',
            timestamp: new Date()
          });
          this.cdRef.detectChanges();
          this.scrollToBottom();
        }
      });
  }

  loadUserConversations(): void {
    const token = localStorage.getItem('token');
    if (!token) return;

    const headers = new HttpHeaders({
      'Authorization': `${token}`
    });

    this.http.get<any>('http://127.0.0.1:5000/chat/conversations', { headers })
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.conversations = response.conversations.map((conv: any) => ({
              id: conv._id,
              title: this.generateConversationTitle(conv.questions),
              lastMessage: conv.questions.length > 0 ? 
                conv.questions[conv.questions.length - 1].questionText : 'New conversation',
              updatedAt: conv.updatedAt
            }));
          }
        },
        error: (error) => {
          console.error('Error loading conversations:', error);
        }
      });
  }

  generateConversationTitle(questions: any[]): string {
    if (!questions || questions.length === 0) return 'New conversation';
    const firstQuestion = questions[0].questionText;
    return firstQuestion.length > 30 
      ? firstQuestion.substring(0, 30) + '...' 
      : firstQuestion;
  }

  loadConversation(conversationId: string): void {
    const token = localStorage.getItem('token');
    if (!token) return;

    this.showHistoryPanel = false;
    const headers = new HttpHeaders({
      'Authorization': `${token}`
    });

    this.http.get<any>(`http://127.0.0.1:5000/chat/conversation/${conversationId}`, { headers })
      .subscribe({
        next: (response) => {
          if (response.success && response.conversation) {
            this.currentConversationId = response.conversation._id;
            this.messages = response.conversation.questions.map((q: any) => ([
              { text: q.questionText, sender: 'user', timestamp: q.timestamp },
              { text: q.answerText, sender: 'bot', timestamp: q.timestamp }
            ])).flat();
            this.cdRef.detectChanges();
            this.scrollToBottom();
          }
        },
        error: (error) => {
          console.error('Error loading conversation:', error);
        }
      });
  }

  startNewConversation(): void {
    this.showHistoryPanel = false;
    this.currentConversationId = null;
    this.messages = [{
      text: "Hello! I'm MobAi. How can I help you today?",
      sender: 'bot',
      timestamp: new Date()
    }];
    this.cdRef.detectChanges();
    this.scrollToBottom();
  }

  sendMessage(): void {
    if (!this.newMessage.trim() || this.isLoading) return;

    const userMessage = this.newMessage;
    
    // Clear the input immediately
    this.newMessage = '';
    
    // Add user message to the array
    this.messages = [...this.messages, { 
      text: userMessage, 
      sender: 'user',
      timestamp: new Date()
    }];
    
    this.isLoading = true;
    
    // Force change detection and scroll
    this.cdRef.detectChanges();
    setTimeout(() => {
      this.scrollToBottom();
    }, 0);

    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': token ? `${token}` : '',
      'Content-Type': 'application/json'
    });

    const body = {
      question: userMessage,
      conversationId: this.currentConversationId
    };

    this.http.post<any>('http://127.0.0.1:5000/chat/ask', body, { headers })
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.currentConversationId = response.conversationId;
            this.messages = [...this.messages, {
              text: response.answer,
              sender: 'bot',
              programs: response.programs,
              timestamp: new Date()
            }];
            this.loadUserConversations();
          }
          this.isLoading = false;
          this.cdRef.detectChanges();
          setTimeout(() => {
            this.scrollToBottom();
          }, 0);
        },
        error: (error) => {
          console.error('Chatbot error:', error);
          this.messages = [...this.messages, {
            text: "Sorry, there was an error connecting to the chatbot service.",
            sender: 'bot',
            timestamp: new Date()
          }];
          this.isLoading = false;
          this.cdRef.detectChanges();
          setTimeout(() => {
            this.scrollToBottom();
          }, 0);
        }
      });
  }

  formatText(text: string): SafeHtml {
    if (!text) return text;
    const formattedText = text.replace(/\n/g, '<br>');
    return this.sanitizer.bypassSecurityTrustHtml(formattedText);
  }
}