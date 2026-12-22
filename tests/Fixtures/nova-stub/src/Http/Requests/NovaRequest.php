<?php

namespace Laravel\Nova\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Test-only stand-in for Laravel Nova's NovaRequest.
 */
class NovaRequest extends FormRequest
{
    // Like Nova, the form sends editMode=create|attach|update|update-attached.
    public function isCreateOrAttachRequest(): bool
    {
        return in_array($this->input('editMode'), ['create', 'attach'], true);
    }

    public function isUpdateOrUpdateAttachedRequest(): bool
    {
        return in_array($this->input('editMode'), ['update', 'update-attached'], true);
    }
}
