<?php

namespace App\Providers;

use App\Mail\Transport\MicrosoftGraphTransport;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // تسجيل الدخول: 5 محاولات في الدقيقة لكل (بريد + IP)، و20 لكل IP، لمنع تخمين كلمات المرور
        RateLimiter::for('login', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email')));

            return [
                Limit::perMinute(5)->by('login:'.$email.'|'.$request->ip())->response(fn () => response()->json([
                    'message' => 'محاولات دخول كثيرة. حاول مرة أخرى بعد دقيقة.',
                ], 429)),
                Limit::perMinute(20)->by('login-ip:'.$request->ip()),
            ];
        });

        Mail::extend('msgraph', function () {
            return new MicrosoftGraphTransport(
                (string) config('services.msgraph.tenant_id', ''),
                (string) config('services.msgraph.client_id', ''),
                (string) config('services.msgraph.client_secret', ''),
                (string) config('services.msgraph.user_id', ''),
                config('services.msgraph.proxy'),
                (int) config('services.msgraph.timeout', 15),
                (int) config('services.msgraph.connect_timeout', 5),
                (int) config('services.msgraph.retries', 2),
                (int) config('services.msgraph.retry_delay', 500),
                (bool) config('services.msgraph.verify_ssl', true),
                config('services.msgraph.ca_bundle'),
            );
        });
    }
}
