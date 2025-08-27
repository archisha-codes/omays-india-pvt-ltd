import React from "react";
import { useParams } from "react-router-dom";
import postDataManager from "../services/postDataManager";

const BlogDetail: React.FC = () => {
  const { id } = useParams();
  const posts = postDataManager.loadPosts() || [];
  const post = posts.find(p => p.id === id);

  if (!post) {
    return <div className="p-6 text-center">Blog not found</div>;
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold mb-4">{post.title}</h1>
      <p className="text-gray-500 mb-6">
        {new Date(post.publishedAt).toLocaleDateString()}
      </p>
      {post.media?.url && (
        <img src={post.media.url} alt={post.title} className="rounded-xl mb-6" />
      )}
      <p className="leading-7 text-lg">{post.content}</p>
    </div>
  );
};

export default BlogDetail;
