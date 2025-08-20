import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';

@Component({
  selector: 'app-sign-up-page',
  templateUrl: './sign-up-page.component.html',
  styleUrls: ['./sign-up-page.component.scss']
})
export class SignUpPageComponent implements OnInit {
  // Form fields
  name: string = '';
  lastname: string = ''; // Added to match backend schema
  email: string = '';
  password: string = '';
  confirmPassword: string = '';
  university: string = '';
  level: string = ''; // Changed from 'year' to match backend schema

  // Dropdown options
  universities: string[] = ['Esprit School of Business', 'ESPRIT School of Engineering'];
  levels: string[] = []; // Changed from 'years' to match backend schema

  constructor(private http: HttpClient, private router: Router) {}

  ngOnInit(): void {
    // Initialize any additional setup if needed
  }

  // Handle university selection change
  onUniversityChange(): void {
    this.level = ''; // Reset level when university changes
    this.levels = this.university === 'Esprit School of Business'
      ? ['1er', '2er', '3er']
      : this.university === 'ESPRIT School of Engineering'
      ? ['1er', '2er', '3er', '4er', '5er']
      : [];
  }

  // Handle form submission
  onSubmit(): void {
    if (this.password !== this.confirmPassword) {
      alert('Passwords do not match!');
      return;
    }

    // Prepare payload for backend
    const payload = {
      name: this.name,
      lastname: this.lastname,
      email: this.email,
      password: this.password,
      university: this.university,
      level: this.level
    };

    // Make POST request to backend signup endpoint
    this.http.post('http://localhost:5000/auth/signup', payload).subscribe({
      next: (response: any) => {
        // Store JWT token (if needed)
        localStorage.setItem('token', response.token);
        // Navigate to /index
        this.router.navigate(['/index']);
        // Reset form
        this.resetForm();
      },
      error: (error) => {
        console.error('Signup error:', error);
        alert(error.error?.message || 'Signup failed. Please try again.');
      }
    });
  }

  // Reset form fields
  private resetForm(): void {
    this.name = '';
    this.lastname = '';
    this.email = '';
    this.password = '';
    this.confirmPassword = '';
    this.university = '';
    this.level = '';
    this.levels = [];
  }
}