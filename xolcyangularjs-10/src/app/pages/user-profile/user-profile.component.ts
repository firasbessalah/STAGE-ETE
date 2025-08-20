import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { EMPTY } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';

interface UserProfile {
  name: string;
  lastname: string;
  email: string;
  university: string;
  level: string;
  password?: string;
  image?: string;
}

interface ApiResponse {
  message: string;
  user?: UserProfile;
  imageUrl?: string;
}

@Component({
  selector: 'app-user-profile',
  templateUrl: './user-profile.component.html',
  styleUrls: ['./user-profile.component.scss']
})
export class UserProfileComponent implements OnInit {
  userForm: FormGroup;
  showPassword = false;
  selectedFile: File | null = null;
  imagePreview: string | null = null;
  uploadMessage: string | null = null;
  isLoading = false;
  currentUser: UserProfile | null = null;

  private readonly apiUrl = 'http://localhost:5000/auth/';
  private readonly defaultImage = 'https://images.pexels.com/photos/774909/pexels-photo-774909.jpeg?auto=compress&cs=tinysrgb&w=150&h=150&fit=crop&crop=face';

  constructor(private fb: FormBuilder, private http: HttpClient, private router: Router) {
    this.userForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      lastname: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      university: ['', [Validators.required]],
      level: ['', [Validators.required]],
      password: ['', [Validators.minLength(6)]]
    });
  }

  ngOnInit(): void {
    this.loadUserData();
  }
loadUserData(): void {
  console.log('loadUserData() called');
  
  const token = this.getToken();
  console.log('Retrieved token:', token ? 'exists' : 'missing');

  if (!token) {
    console.error('No token available - cannot fetch user data');
    return;
  }

  console.log('Making API call to:', `${this.apiUrl}/profile`);
  
  this.http.get<any>(`${this.apiUrl}/profile`, {
    headers: new HttpHeaders({
      'Authorization': `${token}`
    })
  }).subscribe({
    next: (response) => {
      console.log('API Response:', response);
      
      if (!response?.user) {
        console.warn('No user data in response');
        return;
      }

      this.currentUser = response.user;
      console.log('Current user set:', this.currentUser);

      this.userForm.patchValue({
        name: response.user.name,
        lastname: response.user.lastname,
        email: response.user.email,
        university: response.user.university,
        level: response.user.level
      });
      console.log('Form patched with values:', this.userForm.value);

      // Set imagePreview with a robust fallback
      if (response.user.image) {
        // If image is a full URL, use it directly
        if (/^https?:\/\//.test(response.user.image)) {
          this.imagePreview = response.user.image;
        } else {
          // If image is a relative path, construct the full URL with /auth for static serving
          const baseUrl = this.apiUrl.replace(/\/auth\/?$/, '');
          const imagePath = response.user.image.startsWith('/') ? response.user.image : '/' + response.user.image;
          this.imagePreview = `${baseUrl}/auth${imagePath}`;
        }
      } else {
        this.imagePreview = this.defaultImage;
      }

      // Test if the image loads, fallback to default if it fails
      const img = new window.Image();
      img.onload = () => console.log('Image loaded successfully');
      img.onerror = () => {
        console.warn('Image failed to load, using default');
        this.imagePreview = this.defaultImage;
      };
      img.src = this.imagePreview || this.defaultImage;
    },
    error: (error) => {
      console.error('API Error:', error);
    }
  });
}
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const file = input.files[0];
    
    if (!file.type.startsWith('image/')) {
      this.uploadMessage = 'Only image files are allowed!';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.uploadMessage = 'File size exceeds 5MB limit';
      return;
    }

    this.selectedFile = file;
    this.uploadMessage = null;

    const reader = new FileReader();
    reader.onload = () => {
      this.imagePreview = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  onChangePassword(): void {
    this.showPassword = !this.showPassword;
    if (!this.showPassword) {
      this.userForm.get('password')?.reset();
    }
  }

  onSubmit(): void {
    if (this.userForm.invalid) {
      this.markFormAsTouched();
      this.uploadMessage = 'Please correct the form errors';
      return;
    }

    this.isLoading = true;
    this.uploadMessage = null;

    if (this.selectedFile) {
      this.uploadImage().pipe(
        tap((response) => {
          this.handleUploadSuccess(response);
          this.updateUserProfile();
        }),
        catchError((error: HttpErrorResponse) => {
          this.handleUploadError(error);
          return EMPTY;
        })
      ).subscribe();
    } else {
      this.updateUserProfile();
    }
  }

  private uploadImage() {
    const token = this.getToken();
    if (!token) {
      throw new Error('No authentication token found');
    }

    const formData = new FormData();
    formData.append('image', this.selectedFile as File);

    return this.http.put<ApiResponse>(
      `${this.apiUrl}/profile/image`,
      formData,
      { headers: new HttpHeaders({ 'Authorization': `${token}` }) }
    );
  }

  private updateUserProfile(): void {
    const token = this.getToken();
    if (!token) {
      throw new Error('No authentication token found');
    }

    const formData = this.prepareProfileData();

    this.http.put<ApiResponse>(
      `${this.apiUrl}/profile`,
      formData,
      {     headers: new HttpHeaders({
      'Authorization': `${token}`
    
      })}
    ).subscribe({
      next: (response) => {
        this.isLoading = false;
        this.uploadMessage = 'Profile updated successfully!';
        if (response.user) {
          this.currentUser = response.user;
        }
      },
      error: (error: HttpErrorResponse) => {
        this.isLoading = false;
        this.uploadMessage = error.error?.message || 'Profile update failed';
        console.error('Profile update error:', error);
      }
    });
  }

  private handleUploadSuccess(response: ApiResponse): void {
    if (response.imageUrl) {
      // Add cache-busting query so browser loads new image
      const timestamp = new Date().getTime();
      const baseUrl = this.apiUrl.replace(/\/auth\/?$/, '');
      const imagePath = response.imageUrl.startsWith('/') ? response.imageUrl : '/' + response.imageUrl;
      this.imagePreview = `${baseUrl}/auth${imagePath}?t=${timestamp}`;
    }
    this.uploadMessage = response.message;
  }

  private handleUploadError(error: HttpErrorResponse): void {
    this.isLoading = false;
    console.error('Upload error:', error);

    if (error.status === 400) {
      this.uploadMessage = error.error?.message || 'Invalid file format or size';
    } else if (error.status === 401) {
      this.uploadMessage = 'Please login again';
      // Optionally redirect to login
    } else {
      this.uploadMessage = 'Upload failed. Please try again later.';
    }
  }

  private prepareProfileData(): UserProfile {
    const formValue = this.userForm.value;
    const profileData: UserProfile = {
      name: formValue.name,
      lastname: formValue.lastname,
      email: formValue.email,
      university: formValue.university,
      level: formValue.level
    };

    if (formValue.password && this.userForm.get('password')?.valid) {
      profileData.password = formValue.password;
    }

    return profileData;
  }

  private markFormAsTouched(): void {
    Object.values(this.userForm.controls).forEach(control => {
      control.markAsTouched();
    });
  }

  private getToken(): string | null {
    return localStorage.getItem('token');
  }

  onCancel(): void {
 this.router.navigate(['/home'])
  }

  onSave(): void {
    this.onSubmit();
  }
}