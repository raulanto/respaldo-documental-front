import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminUsersApi } from './admin-users.api';

describe('AdminUsersApi', () => {
    let api: AdminUsersApi;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [AdminUsersApi, provideHttpClient(), provideHttpClientTesting()],
        });
        api = TestBed.inject(AdminUsersApi);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('sends the configured initial password through the administrative reset endpoint', async () => {
        const response = api.resetPassword(17, 'inicio0123');
        const request = http.expectOne((item) => item.url.endsWith('/usuarios/17/password'));

        expect(request.request.method).toBe('PUT');
        expect(request.request.body).toEqual({ password: 'inicio0123' });
        request.flush({ success: true, message: null, data: null, errors: null });
        await response;
    });

    it('uses the API deactivation endpoint rather than removing the user record', async () => {
        const response = api.deactivateUser(17);
        const request = http.expectOne((item) => item.url.endsWith('/usuarios/17'));

        expect(request.request.method).toBe('DELETE');
        request.flush({ success: true, message: null, data: null, errors: null });
        await response;
    });
});
