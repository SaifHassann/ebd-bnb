import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { wishlistSchema } from '@ebd/shared';
import { useWishlistAction } from '../../hooks/useWishlists.js';
import { Input } from '../ui/Input.jsx';
import { Button } from '../ui/Button.jsx';
import { Stack } from '../layout/Layout.jsx';
export function WishlistForm({ wishlist, onDone, label = 'Create wishlist' }) {
  const action = useWishlistAction();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(wishlistSchema),
    defaultValues: { name: wishlist?.name ?? '' },
  });
  const submit = handleSubmit(async (body) => {
    try {
      const created = await action.mutateAsync({
        id: wishlist?._id,
        method: wishlist ? 'PATCH' : 'POST',
        body,
      });
      await onDone(created);
    } catch {
      /* Keep the name for retry. */
    }
  });
  return (
    <form onSubmit={submit}>
      <Stack>
        <Input
          label="Wishlist name"
          maxLength={60}
          {...register('name')}
          error={errors.name?.message}
        />
        {action.error && <p role="alert">{action.error.message}</p>}
        <Button type="submit" disabled={action.isPending}>
          {action.isPending ? 'Saving…' : label}
        </Button>
      </Stack>
    </form>
  );
}
