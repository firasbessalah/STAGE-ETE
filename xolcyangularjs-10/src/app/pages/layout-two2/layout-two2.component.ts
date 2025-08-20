import { Component, OnInit, OnDestroy } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-layout-two2',
  templateUrl: './layout-two2.component.html',
  styleUrls: ['./layout-two2.component.scss']
})
export class LayoutTwo2Component implements OnInit, OnDestroy {
  currentSection = 'home';
  heading: string = "Let's Find The Best Plan For your Education.";
  isLoggedIn: boolean = false;
  private authSubscription?: Subscription;

  constructor(
    private modalService: NgbModal,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.checkAuthStatus();
    this.setupAuthListener();
    this.checkTokenExpiration();
  }

  ngOnDestroy(): void {
    this.authSubscription?.unsubscribe();
  }

  /**
   * Check initial authentication status
   */
  private checkAuthStatus(): void {
    this.isLoggedIn = this.isAuthenticated();
  }

  /**
   * Setup authentication state listener
   */
  private setupAuthListener(): void {
    // Listen for storage events (like from other tabs)
    window.addEventListener('storage', (event) => {
      if (event.key === 'authToken') {
        this.checkAuthStatus();
      }
    });
  }

  /**
   * Check if token is expired
   */
  private checkTokenExpiration(): void {
    if (this.isTokenExpired()) {
      this.logout();
    }
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    const token = localStorage.getItem('authToken');
    if (!token) return false;
    
    // Check token expiration if exists
    const expiration = localStorage.getItem('tokenExpiration');
    if (expiration) {
      return new Date().getTime() < parseInt(expiration, 10);
    }
    
    return true;
  }

  /**
   * Check if token is expired
   */
  private isTokenExpired(): boolean {
    const expiration = localStorage.getItem('tokenExpiration');
    if (!expiration) return false;
    
    return new Date().getTime() > parseInt(expiration, 10);
  }

  /**
   * Logout method
   */
  p(): void {
 this.router.navigate(['/user-profile'])
  };


  logout(): void {
    // Clear all authentication data
    localStorage.removeItem('token');
    localStorage.removeItem('userData');
        localStorage.removeItem('_grecaptcha');
    localStorage.removeItem('tokenExpiration');
    
    // Update authentication state
    this.isLoggedIn = false;
    
    // Optional: Notify backend about logout
    // this.notifyBackendLogout();
    
    // Redirect to login page
    this.router.navigate(['/index'], {
      queryParams: { logout: 'success' },
      replaceUrl: true
    });
  }

  /**
   * Optional: Notify backend about logout
   */
  private notifyBackendLogout(): void {
    // Implement API call to notify backend about logout
    // Example:
    // this.http.post('/api/auth/logout', {}).subscribe();
  }

  /**
   * Window scroll method
   */
  windowScroll(): void {
    const navbar = document.getElementById('navbar');
    if (document.body.scrollTop > 40 || document.documentElement.scrollTop > 40) {
      navbar?.classList.add('nav-sticky');
    } else {
      navbar?.classList.remove('nav-sticky');
    }
  }

  /**
   * Open modal
   */
  openModal(content: any): void {
    this.modalService.open(content, { 
      windowClass: 'dark-modal', 
      size: 'lg', 
      centered: true 
    });
  }

  /**
   * Section changed method
   */
  onSectionChange(sectionId: string): void {
    this.currentSection = sectionId;
  }

  /**
   * Toggle navbar
   */
  toggleMenu(): void {
    document.getElementById('navbarNav')?.classList.toggle('show');
  }
}