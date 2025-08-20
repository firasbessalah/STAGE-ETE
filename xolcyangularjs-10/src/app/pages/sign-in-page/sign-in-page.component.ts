import { Component, AfterViewInit, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { NgForm } from '@angular/forms';

declare var grecaptcha: any;

@Component({
  selector: 'app-sign-in-page',
  templateUrl: './sign-in-page.component.html',
  styleUrls: ['./sign-in-page.component.scss']
})
export class SignInPageComponent implements AfterViewInit, OnDestroy {
  email: string = '';
  password: string = '';
  captchaResolved: boolean = false;
  captchaToken: string = '';
  captchaInvalid: boolean = false;
  recaptchaWidgetId: number | null = null;
  isLoading: boolean = false;
  errorMessage: string | null = null;

  constructor(
    private http: HttpClient,
    private router: Router,
    private cdRef: ChangeDetectorRef
  ) {}

  ngAfterViewInit(): void {
    this.loadRecaptcha();
    this.checkExistingSession();
  }

  ngOnDestroy(): void {
    this.cleanupRecaptcha();
  }

  private checkExistingSession(): void {
    if (this.getToken()) {
      this.router.navigate(['/home']); // Or your default authenticated route
    }
  }

  private loadRecaptcha(): void {
    if (typeof grecaptcha === 'undefined') {
      this.addRecaptchaScript();
    } else {
      this.renderRecaptcha();
    }
  }

  private addRecaptchaScript(): void {
    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      grecaptcha.ready(() => {
        this.renderRecaptcha();
      });
    };
    document.body.appendChild(script);
  }

  private renderRecaptcha(): void {
    const container = document.getElementById('recaptcha-container');
    if (!container) {
      console.error('reCAPTCHA container element not found');
      return;
    }

    if (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    this.recaptchaWidgetId = grecaptcha.render(container, {
      sitekey: '6Lf7r-EqAAAAAO4wc5S9o3ZhF5ronTLKiptJZFKp',
      callback: (token: string) => this.handleCaptchaResolve(token),
      'expired-callback': () => this.handleCaptchaExpired(),
      'error-callback': () => this.handleCaptchaError(),
      size: 'normal',
      theme: 'light'
    });
  }

  private cleanupRecaptcha(): void {
    if (typeof grecaptcha !== 'undefined' && this.recaptchaWidgetId !== null) {
      grecaptcha.reset(this.recaptchaWidgetId);
    }
  }

  handleCaptchaResolve(token: string): void {
    this.captchaToken = token;
    this.captchaResolved = true;
    this.captchaInvalid = false;
    this.errorMessage = null;
    this.cdRef.detectChanges();
  }

  handleCaptchaExpired(): void {
    this.captchaResolved = false;
    this.captchaToken = '';
    this.captchaInvalid = true;
    this.cdRef.detectChanges();
  }

  handleCaptchaError(): void {
    this.captchaResolved = false;
    this.captchaToken = '';
    this.captchaInvalid = true;
    this.cdRef.detectChanges();
  }

  onSubmit(form: NgForm): void {
    if (!form.valid || !this.captchaResolved) {
      this.captchaInvalid = !this.captchaResolved;
      this.errorMessage = this.captchaInvalid 
        ? 'Please complete the CAPTCHA verification' 
        : 'Please fill all required fields';
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;

    const payload = {
      email: this.email.trim(),
      password: this.password,
      captchaToken: this.captchaToken
    };

    this.http.post('http://localhost:5000/auth/login', payload).subscribe({
      next: (response: any) => {
        this.handleLoginSuccess(response);
      },
      error: (error) => {
        this.handleLoginError(error);
      }
    });
  }

  private handleLoginSuccess(response: any): void {
    console.log('Login success:', response);
    
    // Store authentication data
    if (response?.token) {
      this.setToken(response.token);
      
      if (response.user) {
        this.setUser(response.user);
      }
      
      // Set token expiration if provided
      if (response.expiresIn) {
        this.setTokenExpiration(response.expiresIn);
      }
    }
    
    // Redirect
    const redirectTo = response?.redirectTo || '/home';
    this.router.navigate([redirectTo]);
    
    this.isLoading = false;
  }

  private handleLoginError(error: any): void {
    console.error('Login error:', error);
    this.isLoading = false;
    this.resetCaptcha();
    
    if (error.status === 400) {
      const serverMessage = error.error?.message;
      
      if (serverMessage === 'reCAPTCHA validation failed') {
        this.errorMessage = 'CAPTCHA verification failed. Please try again.';
      } else if (serverMessage === 'Wrong Email') {
        this.errorMessage = 'The email you entered does not exist.';
      } else if (serverMessage === 'Wrong password') {
        this.errorMessage = 'The password you entered is incorrect.';
      } else {
        this.errorMessage = serverMessage || 'Invalid request. Please check your input.';
      }
    } else if (error.status === 0) {
      this.errorMessage = 'Cannot connect to the server. Please check your internet connection.';
    } else if (error.status >= 500) {
      this.errorMessage = 'Server error. Please try again later.';
    } else {
      this.errorMessage = 'An unexpected error occurred. Please try again.';
    }
    
    this.cdRef.detectChanges();
  }

  private resetCaptcha(): void {
    this.captchaResolved = false;
    this.captchaToken = '';
    this.captchaInvalid = true;
    if (typeof grecaptcha !== 'undefined' && this.recaptchaWidgetId !== null) {
      grecaptcha.reset(this.recaptchaWidgetId);
    }
    this.cdRef.detectChanges();
  }

  // Token management methods
  private setToken(token: string): void {
    localStorage.setItem('token', token);
  }

  private getToken(): string | null {
    return localStorage.getItem('token');
  }

  private setUser(user: any): void {
    localStorage.setItem('userData', JSON.stringify(user));
  }

  private setTokenExpiration(expiresIn: number): void {
    const expirationTime = new Date().getTime() + expiresIn * 1000;
    localStorage.setItem('tokenExpiration', expirationTime.toString());
  }

  private isTokenExpired(): boolean {
    const expiration = localStorage.getItem('tokenExpiration');
    if (!expiration) return true;
    
    return new Date().getTime() > parseInt(expiration, 10);
  }

  // Public method for other components to check auth status
  isAuthenticated(): boolean {
    return !!this.getToken() && !this.isTokenExpired();
  }
}