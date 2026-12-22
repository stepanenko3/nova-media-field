<?php

namespace Stepanenko3\NovaMediaField\Tests;

use Illuminate\Foundation\Auth\User;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Http\UploadedFile;
use PHPUnit\Framework\Attributes\Test;
use Stepanenko3\NovaMediaField\Tests\Fixtures\App\Post;

class RegenerateTest extends TestCase
{
    private const URL = '/nova-vendor/stepanenko3/nova-media-field/%s/regenerate';

    #[Test]
    public function guests_cannot_regenerate(): void
    {
        $media = Post::create()->addMedia(UploadedFile::fake()->image('a.jpg'))->toMediaCollection('images');

        $this->postJson(sprintf(self::URL, $media->id))->assertUnauthorized();
    }

    #[Test]
    public function nova_users_regenerate_conversions(): void
    {
        $media = Post::create()->addMedia(UploadedFile::fake()->image('a.jpg'))->toMediaCollection('images');

        $this->actingAs(new User())
            ->withoutMiddleware(VerifyCsrfToken::class)
            ->postJson(sprintf(self::URL, $media->id))
            ->assertOk()
            ->assertExactJson(['success' => true]);

        $this->actingAs(new User())
            ->withoutMiddleware(VerifyCsrfToken::class)
            ->postJson(sprintf(self::URL, 999))
            ->assertNotFound();
    }
}
