import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';


import { LayoutTwo2Component } from './layout-two2/layout-two2.component';
import { SignInPageComponent } from './sign-in-page/sign-in-page.component';
import { SignUpPageComponent } from './sign-up-page/sign-up-page.component';
import { UserProfileComponent } from './user-profile/user-profile.component';
import { ChatComponent } from './chat/chat.component';

const routes: Routes = [
  {
    path: '',
    redirectTo: 'index',
    pathMatch: 'full'
  },
  {
    path: 'home',
    component: LayoutTwo2Component
  },
  
    {
    path: 'index',
    component: SignInPageComponent
  },
    {
    path: 'sign-up',
    component: SignUpPageComponent
  },
     {
    path: 'user-profile',
    component: UserProfileComponent
  },
 {
    path: 'chatbot',
    component: ChatComponent
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PagesRoutingModule { }
